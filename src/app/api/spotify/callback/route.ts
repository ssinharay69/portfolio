import { finishConnect } from '@/lib/spotify/client';

/**
 * GET /api/spotify/callback: Spotify sends the browser back here after you allow access.
 * No admin cookie is needed: the one-time `state` check proves this answers a connect
 * request the admin started in the last 10 minutes.
 */
export async function GET(req: Request) {
  const url = new URL(req.url);
  try {
    return Response.redirect(await finishConnect(url.searchParams, url.origin), 303);
  } catch (err) {
    console.error('[spotify] callback failed', err);
    return new Response('Connecting Spotify failed. Go back to the admin and try again.', {
      status: 500,
    });
  }
}
