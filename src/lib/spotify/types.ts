/** What GET /api/now-playing returns. Shared by the server and the status bar. */
export type Track = { title: string; artists: string; url: string | null };

export type NowPlaying =
  | { state: 'playing'; track: Track; progressMs: number; durationMs: number }
  | { state: 'recent'; track: Track; playedAt: string } // last played (or paused) track
  | { state: 'offline' } // connected, but Spotify couldn't be reached or returned nothing
  | { state: 'off' }; // not connected, or switched off in Settings: the bar shows nothing
