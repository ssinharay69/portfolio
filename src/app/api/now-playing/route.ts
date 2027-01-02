import { getSiteSettings } from '@/lib/data';
import { nowPlaying } from '@/lib/spotify/client';
import type { NowPlaying } from '@/lib/spotify/types';

/**
 * GET /api/now-playing: what the status bar shows. Playing now, else the last played track,
 * else offline; { state: 'off' } when not connected or switched off in Settings.
 * Cached for 5 s (in the server and on Netlify's CDN), so Spotify is asked about 12 times a
 * minute at most, however many people are on the site.
 */
export async function GET() {
  let body: NowPlaying = { state: 'off' };
  try {
    const settings = await getSiteSettings();
    if (settings.showNowPlaying) body = (await nowPlaying()).data;
  } catch (err) {
    console.error('[now-playing]', err);
    body = { state: 'offline' };
  }
  const cache = 'public, max-age=0, s-maxage=5, stale-while-revalidate=5';
  return Response.json(body, {
    headers: {
      'Cache-Control': cache,
      'CDN-Cache-Control': cache,
      'Netlify-CDN-Cache-Control': cache,
    },
  });
}
