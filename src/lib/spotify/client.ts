import 'server-only';
import { randomBytes } from 'node:crypto';
import { connectDB } from '@/lib/db/connect';
import { Secret } from '@/lib/db/models';
import { serverEnv } from '@/lib/env';
import { seal, unseal } from './seal';
import type { NowPlaying, Track } from './types';

/**
 * Spotify, server side only.
 *
 * Connecting is a normal OAuth "authorization code" flow, done once by you from the admin:
 * Spotify sends back a code, which is swapped for a long-lived refresh token (stored encrypted
 * in `secrets`). Every hour-long access token after that is made from the refresh token, so
 * visitors never touch Spotify themselves; the site asks on your behalf.
 */
const SCOPES = 'user-read-currently-playing user-read-recently-played';
const K = {
  refresh: 'spotify:refresh',
  access: 'spotify:access',
  state: 'spotify:state',
  account: 'spotify:account',
  seen: 'spotify:seen', // the last track this site saw playing, and when
};

export function spotifyConfigured() {
  const env = serverEnv();
  return Boolean(env.SPOTIFY_CLIENT_ID && env.SPOTIFY_CLIENT_SECRET);
}

/** The exact redirect URI to register with Spotify. */
export function redirectUri(origin: string) {
  const env = serverEnv();
  if (env.SPOTIFY_REDIRECT_URI) return env.SPOTIFY_REDIRECT_URI;
  const u = new URL('/api/spotify/callback', origin);
  if (u.hostname === 'localhost') u.hostname = '127.0.0.1';
  return u.toString();
}

const basic = () => {
  const env = serverEnv();
  return `Basic ${Buffer.from(`${env.SPOTIFY_CLIENT_ID}:${env.SPOTIFY_CLIENT_SECRET}`).toString('base64')}`;
};

async function getSecret(key: string) {
  const doc = await Secret.findOne({ key }).lean();
  return doc?.value ?? null;
}
const setSecret = (key: string, value: string) =>
  Secret.updateOne({ key }, { $set: { value } }, { upsert: true });

/* ---------- connect ---------- */

/**
 * Start connecting: remember a random `state` (one use, 10 minutes) and where to come back to.
 * State lives in the database, not a cookie, because in development Spotify returns to
 * 127.0.0.1 while the admin runs on localhost, and browsers keep their cookies apart.
 */
export async function startConnect(origin: string) {
  await connectDB();
  const state = randomBytes(24).toString('base64url');
  await setSecret(
    K.state,
    JSON.stringify({
      state,
      returnTo: `${origin}/admin/now-playing`,
      exp: Date.now() + 10 * 60_000,
    })
  );
  const q = new URLSearchParams({
    client_id: serverEnv().SPOTIFY_CLIENT_ID!,
    response_type: 'code',
    redirect_uri: redirectUri(origin),
    scope: SCOPES,
    state,
    show_dialog: 'true',
  });
  return `https://accounts.spotify.com/authorize?${q}`;
}

/** Finish connecting. Returns where to send the browser next. */
export async function finishConnect(params: URLSearchParams, origin: string): Promise<string> {
  await connectDB();
  const saved = JSON.parse((await getSecret(K.state)) ?? 'null') as {
    state: string;
    returnTo: string;
    exp: number;
  } | null;
  await Secret.deleteOne({ key: K.state }); // one use only
  const back = (result: string) =>
    `${saved?.returnTo ?? `${origin}/admin/now-playing`}?spotify=${result}`;
  if (!saved || saved.exp < Date.now() || params.get('state') !== saved.state)
    return back('expired');
  if (params.get('error')) return back('denied');
  const code = params.get('code');
  if (!code) return back('failed');

  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: basic(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(origin),
    }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok) {
    console.error('[spotify] code exchange failed', res.status, (await res.text()).slice(0, 200));
    return back('failed');
  }
  const t = (await res.json()) as {
    access_token: string;
    refresh_token: string;
    expires_in: number;
  };
  await setSecret(K.refresh, seal(t.refresh_token));
  await setSecret(
    K.access,
    seal(JSON.stringify({ token: t.access_token, exp: Date.now() + (t.expires_in - 60) * 1000 }))
  );
  const me = await fetch('https://api.spotify.com/v1/me', {
    headers: { Authorization: `Bearer ${t.access_token}` },
    signal: AbortSignal.timeout(8000),
  });
  const profile = me.ok ? ((await me.json()) as { display_name?: string; id: string }) : null;
  await setSecret(
    K.account,
    JSON.stringify({
      name: profile?.display_name || profile?.id || 'Spotify account',
      connectedAt: new Date().toISOString(),
    })
  );
  cache = null;
  lastGood = null;
  return back('connected');
}

export async function disconnect() {
  await connectDB();
  await Secret.deleteMany({ key: { $in: Object.values(K) } });
  cache = null;
  lastGood = null;
}

export async function account(): Promise<{ name: string; connectedAt: string } | null> {
  await connectDB();
  if (!(await getSecret(K.refresh))) return null;
  return (
    JSON.parse((await getSecret(K.account)) ?? 'null') ?? {
      name: 'Spotify account',
      connectedAt: '',
    }
  );
}

/* ---------- tokens ---------- */

class SpotifyError extends Error {}

/** A valid access token, refreshed when it has expired. null = not connected. */
async function accessToken(): Promise<string | null> {
  const refreshSealed = await getSecret(K.refresh);
  if (!refreshSealed) return null;
  const cached = await getSecret(K.access);
  const a = cached
    ? (JSON.parse(unseal(cached) ?? 'null') as { token: string; exp: number } | null)
    : null;
  if (a && a.exp > Date.now()) return a.token;

  const refresh = unseal(refreshSealed);
  if (!refresh)
    throw new SpotifyError(
      'The saved token could not be decrypted (AUTH_SECRET changed?). Connect again.'
    );
  const res = await fetch('https://accounts.spotify.com/api/token', {
    method: 'POST',
    headers: { Authorization: basic(), 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: refresh }),
    signal: AbortSignal.timeout(8000),
  });
  if (!res.ok)
    throw new SpotifyError(
      `Spotify refused the token refresh (${res.status}). If you removed access, connect again.`
    );
  const t = (await res.json()) as {
    access_token: string;
    refresh_token?: string;
    expires_in: number;
  };
  await setSecret(
    K.access,
    seal(JSON.stringify({ token: t.access_token, exp: Date.now() + (t.expires_in - 60) * 1000 }))
  );
  if (t.refresh_token) await setSecret(K.refresh, seal(t.refresh_token)); // Spotify sometimes rotates it
  return t.access_token;
}

/* ---------- now playing ---------- */

type SpotifyTrack = {
  name: string;
  artists?: { name: string }[];
  external_urls?: { spotify?: string };
  duration_ms?: number;
};
const toTrack = (t: SpotifyTrack): Track => ({
  title: t.name,
  artists: (t.artists ?? []).map((a) => a.name).join(', '),
  url: t.external_urls?.spotify ?? null,
});

async function api(path: string, token: string) {
  const res = await fetch(`https://api.spotify.com/v1${path}`, {
    headers: { Authorization: `Bearer ${token}` },
    signal: AbortSignal.timeout(8000),
    cache: 'no-store',
  });
  if (res.status === 204) return null;
  if (!res.ok) throw new SpotifyError(`Spotify answered ${res.status} for ${path}`);
  return res.json();
}

type Now = {
  is_playing?: boolean;
  progress_ms?: number;
  item?: (SpotifyTrack & { type?: string }) | null;
} | null;
type Recent = { items?: { track: SpotifyTrack; played_at: string }[] } | null;

/**
 * Ask Spotify: playing → paused (the track still loaded) → last played → offline.
 * Both endpoints are asked at once, so one slow answer doesn't double the wait.
 * Never invents a track.
 */
async function lookup(): Promise<{ data: NowPlaying; error?: string }> {
  await connectDB();
  let token: string | null;
  try {
    token = await accessToken();
  } catch (err) {
    return { data: { state: 'offline' }, error: (err as Error).message };
  }
  if (!token) return { data: { state: 'off' } };
  const [nowR, recentR] = await Promise.allSettled([
    api('/me/player/currently-playing', token) as Promise<Now>,
    api('/me/player/recently-played?limit=1', token) as Promise<Recent>,
  ]);
  if (nowR.status === 'rejected') {
    // can't tell what's playing: don't guess from the history, let the caller keep the last answer
    const error = (nowR.reason as Error).message;
    console.error('[spotify]', error);
    return { data: { state: 'offline' }, error };
  }
  const now = nowR.value;
  const item = now?.item && now.item.type !== 'episode' ? now.item : null;
  if (now?.is_playing && item) {
    const track = toTrack(item);
    await rememberSeen(track);
    return {
      data: {
        state: 'playing',
        track,
        progressMs: now.progress_ms ?? 0,
        durationMs: item.duration_ms ?? 0,
      },
    };
  }
  if (item) return { data: { state: 'paused', track: toTrack(item) } };

  // Nothing active. Spotify's history only lists a song once it has been played through (or
  // for a while), so a song you stopped halfway can be missing from it. Use whichever is newer:
  // the history's top song, or the last song this site itself saw playing.
  const last = recentR.status === 'fulfilled' ? recentR.value?.items?.[0] : undefined;
  const seen = await readSeen();
  if (seen && (!last || new Date(seen.at) > new Date(last.played_at))) {
    return { data: { state: 'recent', track: seen.track, playedAt: seen.at } };
  }
  if (last)
    return { data: { state: 'recent', track: toTrack(last.track), playedAt: last.played_at } };
  return { data: { state: 'offline' } };
}

type Seen = { track: Track; at: string };

async function readSeen(): Promise<Seen | null> {
  try {
    return JSON.parse((await getSecret(K.seen)) ?? 'null') as Seen | null;
  } catch {
    return null;
  }
}

/** Stored in the database (not memory) because Netlify starts fresh server instances often. */
let seenCache: Seen | null = null;
async function rememberSeen(track: Track) {
  const same =
    seenCache && seenCache.track.title === track.title && seenCache.track.artists === track.artists;
  if (same && Date.now() - new Date(seenCache!.at).getTime() < 30_000) return; // at most every 30 s per song
  seenCache = { track, at: new Date().toISOString() };
  await setSecret(K.seen, JSON.stringify(seenCache));
}

/**
 * At most one Spotify lookup per 5 seconds per server instance, however many visitors ask.
 * If Spotify has a brief hiccup, the last good answer (up to 5 minutes old) is served instead
 * of "unreachable", so one slow request doesn't wipe the status bar.
 */
const TTL = 5_000;
const GRACE = 5 * 60_000;
let cache: { at: number; value: Promise<{ data: NowPlaying; error?: string }> } | null = null;
let lastGood: { at: number; data: NowPlaying } | null = null;

export function nowPlaying() {
  if (!cache || Date.now() - cache.at > TTL) {
    cache = {
      at: Date.now(),
      value: lookup().then((r) => {
        if (r.data.state !== 'offline') lastGood = { at: Date.now(), data: r.data };
        else if (lastGood && Date.now() - lastGood.at < GRACE) return { ...r, data: lastGood.data };
        return r;
      }),
    };
  }
  return cache.value;
}
