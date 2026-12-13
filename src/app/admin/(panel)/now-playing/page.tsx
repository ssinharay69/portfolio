import { headers } from 'next/headers';
import { account, nowPlaying, redirectUri, spotifyConfigured } from '@/lib/spotify/client';
import { PageHead } from '../_ui/PageHead';
import { NowPlayingAdmin } from './NowPlayingAdmin';

const RESULTS: Record<string, { text: string; bad?: boolean }> = {
  connected: { text: 'Spotify is connected.' },
  denied: { text: 'Spotify access was not allowed, so nothing changed.', bad: true },
  expired: {
    text: 'That connect link expired or was already used. Click Connect again.',
    bad: true,
  },
  failed: {
    text: 'Spotify did not accept the connection. Check the client ID, secret and redirect URI, then try again.',
    bad: true,
  },
  'not-configured': { text: 'Add SPOTIFY_CLIENT_ID and SPOTIFY_CLIENT_SECRET first.', bad: true },
};

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ spotify?: string }>;
}) {
  const { spotify } = await searchParams;
  const configured = spotifyConfigured();
  const acct = configured ? await account() : null;
  const live = acct ? await nowPlaying() : null;
  const h = await headers();
  const origin = `${h.get('x-forwarded-proto') ?? 'http'}://${h.get('host') ?? 'localhost:3001'}`;
  return (
    <>
      <PageHead slug="now-playing" />
      <NowPlayingAdmin
        configured={configured}
        account={acct}
        live={live}
        redirect={redirectUri(origin)}
        result={spotify ? (RESULTS[spotify] ?? null) : null}
      />
    </>
  );
}
