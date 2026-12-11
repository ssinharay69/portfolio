'use client';
import { cx } from '@/lib/cx';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { AudioLines, Copy, Unplug } from 'lucide-react';
import { disconnectSpotify } from '@/lib/admin/actions';
import type { NowPlaying } from '@/lib/spotify/types';
import { Panel } from '../_ui/controls';

type Props = {
  configured: boolean;
  account: { name: string; connectedAt: string } | null;
  live: { data: NowPlaying; error?: string } | null;
  redirect: string;
  result: { text: string; bad?: boolean } | null;
};

function describe(d: NowPlaying) {
  switch (d.state) {
    case 'playing':
      return `now playing: ${d.track.title} — ${d.track.artists}`;
    case 'paused':
      return `paused: ${d.track.title} — ${d.track.artists}`;
    case 'recent':
      return `last played: ${d.track.title} — ${d.track.artists}`;
    case 'offline':
      return 'spotify unreachable';
    default:
      return '(nothing)';
  }
}

export function NowPlayingAdmin({ configured, account, live, redirect, result }: Props) {
  const router = useRouter();
  const [busy, start] = useTransition();
  const [note, setNote] = useState(result);
  const [copied, setCopied] = useState(false);

  const disconnect = () => {
    if (
      !confirm('Disconnect Spotify? The status bar stops showing tracks until you connect again.')
    )
      return;
    start(async () => {
      const res = await disconnectSpotify();
      setNote(
        res.ok
          ? { text: 'Spotify disconnected. The saved token was deleted.' }
          : { text: res.message ?? 'Could not disconnect.', bad: true }
      );
      router.replace('/admin/now-playing');
      router.refresh();
    });
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(redirect);
      setCopied(true);
      setTimeout(() => setCopied(false), 1500);
    } catch {}
  };

  return (
    <>
      {note ? (
        <p
          className={cx('hint', note.bad && 'bad')}
          role="status"
          style={{ margin: '0 0 14px', fontSize: 13 }}
        >
          {note.text}
        </p>
      ) : null}

      <Panel
        title="Spotify"
        sub="Shows what you're listening to in the site's status bar. Read-only: the site can't play, pause or change anything."
      >
        {account ? (
          <div className="file-row">
            <div className="file-ic">
              <AudioLines className="lucide" aria-hidden="true" />
            </div>
            <div className="grow">
              <b>Connected as {account.name}</b>
              <span className="hint">The status bar shows: {live ? describe(live.data) : '…'}</span>
              {live?.error ? <span className="hint bad">{live.error}</span> : null}
            </div>
            <div className="file-acts">
              <a className="btn btn-s" href="/api/spotify/connect">
                Reconnect
              </a>
              <button
                type="button"
                className="ico del"
                aria-label="Disconnect Spotify"
                title="Disconnect"
                disabled={busy}
                onClick={disconnect}
              >
                <Unplug className="lucide" aria-hidden="true" />
              </button>
            </div>
          </div>
        ) : configured ? (
          <div className="file-row">
            <div className="file-ic">
              <AudioLines className="lucide" aria-hidden="true" />
            </div>
            <div className="grow">
              <b>Not connected</b>
              <span className="hint">The status bar shows nothing until you connect.</span>
            </div>
            <a className="btn btn-p" href="/api/spotify/connect">
              Connect Spotify
            </a>
          </div>
        ) : (
          <div className="empty" style={{ padding: '18px 0' }}>
            <b>Spotify keys missing</b>
            Add <code>SPOTIFY_CLIENT_ID</code> and <code>SPOTIFY_CLIENT_SECRET</code>, then restart
            the server.
          </div>
        )}
      </Panel>

      <Panel
        title="Setup"
        sub="Once per environment (local and live each need their redirect URI in the Spotify app)."
      >
        <ol className="steps">
          <li>
            Create an app at{' '}
            <a href="https://developer.spotify.com/dashboard" target="_blank" rel="noreferrer">
              developer.spotify.com/dashboard
            </a>
            ; tick <b>Web API</b>.
          </li>
          <li>
            Add this <b>Redirect URI</b> exactly:
            <span className="copy-row">
              <code>{redirect}</code>
              <button
                type="button"
                className="ico"
                aria-label="Copy redirect URI"
                title={copied ? 'Copied' : 'Copy'}
                onClick={copy}
              >
                <Copy className="lucide" aria-hidden="true" />
              </button>
            </span>
          </li>
          <li>
            Put the app&apos;s Client ID and Client secret in <code>SPOTIFY_CLIENT_ID</code> and{' '}
            <code>SPOTIFY_CLIENT_SECRET</code>, then restart.
          </li>
          <li>Click Connect Spotify and allow access.</li>
        </ol>
        <p className="hint" style={{ margin: '10px 0 0' }}>
          The status bar can be hidden any time in Settings → Show now playing.
        </p>
      </Panel>
    </>
  );
}
