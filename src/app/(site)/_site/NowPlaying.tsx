'use client';
import { useEffect, useState } from 'react';
import type { NowPlaying as Data } from '@/lib/spotify/types';
import { Marquee } from './Marquee';

const ago = (iso: string) => {
  const m = Math.round((Date.now() - new Date(iso).getTime()) / 60_000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m}m ago`;
  const h = Math.round(m / 60);
  return h < 24 ? `${h}h ago` : `${Math.round(h / 24)}d ago`;
};

/**
 * Spotify can't push changes to us, so we ask. While a song plays: every 8 s (catches skips
 * and pauses), and right when the current song should end (catches the next song on time).
 * Otherwise every 30 s.
 */
function delay(d: Data | null) {
  if (d?.state !== 'playing') return 30_000;
  const left = d.durationMs - d.progressMs;
  return left > 0 ? Math.max(1_500, Math.min(8_000, left + 1_500)) : 8_000;
}

/**
 * The status bar's Spotify line, from /api/now-playing: what's playing, else the last track,
 * else "spotify unreachable" (only after 3 failed checks in a row). Never a sample track.
 * Checks only while the tab is visible.
 * Without JS it shows nothing; with reduced motion the little bars stay still.
 */
export function NowPlaying() {
  const [data, setData] = useState<Data | null>(null);

  useEffect(() => {
    let stop = false;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let misses = 0; // offline answers in a row: one blip keeps the last track on screen
    const load = async () => {
      clearTimeout(timer);
      let next: Data | null = null;
      if (document.visibilityState === 'visible') {
        try {
          const res = await fetch('/api/now-playing');
          next = res.ok ? ((await res.json()) as Data) : { state: 'offline' };
        } catch {
          next = { state: 'offline' };
        }
        misses = next.state === 'offline' ? misses + 1 : 0;
        if (!stop && (next.state !== 'offline' || misses >= 3)) setData(next);
      }
      if (!stop) timer = setTimeout(load, delay(next));
    };
    load();
    const onVisible = () => document.visibilityState === 'visible' && load();
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('focus', onVisible);
    return () => {
      stop = true;
      clearTimeout(timer);
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('focus', onVisible);
    };
  }, []);

  if (!data || data.state === 'off') return null;
  if (data.state === 'offline') return <span className="np dim">spotify unreachable</span>;

  const { track } = data;
  const name = `${track.title} — ${track.artists}`;
  const title = track.url ? (
    <a href={track.url} target="_blank" rel="noreferrer">
      {name}
    </a>
  ) : (
    name
  );
  // The state is an icon (its words are for screen readers); the song and artist scroll when they don't fit.
  return data.state === 'playing' ? (
    <span className="np">
      <span className="eq" aria-hidden="true" title="now playing">
        <i />
        <i />
        <i />
      </span>
      <span className="sr-only">now playing: </span>
      <Marquee label={name}>{title}</Marquee>
    </span>
  ) : data.state === 'paused' ? (
    <span className="np">
      <span className="ico" aria-hidden="true" title="paused">
        <svg viewBox="0 0 10 10">
          <rect x="1.5" y="1" width="2.5" height="8" />
          <rect x="6" y="1" width="2.5" height="8" />
        </svg>
      </span>
      <span className="sr-only">paused: </span>
      <Marquee label={name}>{title}</Marquee>
    </span>
  ) : (
    <span className="np">
      <span className="ico" aria-hidden="true" title="last played">
        <svg
          viewBox="0 0 12 12"
          fill="none"
          strokeWidth="1.3"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M2.2 4.2A4.3 4.3 0 1 1 1.7 6.6" />
          <path d="M1.6 1.8v2.6h2.6" />
          <path d="M6 3.6V6l1.6 1" />
        </svg>
      </span>
      <span className="sr-only">last played: </span>
      <Marquee label={name}>
        {title} <span className="dim">· {ago(data.playedAt)}</span>
      </Marquee>
    </span>
  );
}
