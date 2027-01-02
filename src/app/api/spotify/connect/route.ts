import { currentAdmin } from '@/auth';
import { spotifyConfigured, startConnect } from '@/lib/spotify/client';

/** GET /api/spotify/connect: admin only. Sends you to Spotify to allow access. */
export async function GET(req: Request) {
  const origin = new URL(req.url).origin;
  if (!(await currentAdmin()))
    return Response.redirect(`${origin}/admin/sign-in?next=/admin/now-playing`, 303);
  if (!spotifyConfigured())
    return Response.redirect(`${origin}/admin/now-playing?spotify=not-configured`, 303);
  return Response.redirect(await startConnect(origin), 303);
}
