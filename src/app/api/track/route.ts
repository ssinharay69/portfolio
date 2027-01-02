import { z } from 'zod';
import { connectDB } from '@/lib/db/connect';
import { DEVICES, Visit } from '@/lib/db/models';
import { getSiteSettings } from '@/lib/data';

/**
 * POST /api/track: one page view from the site's beacon. Always answers 204 (a beacon can't
 * read the answer anyway). Nothing is stored when:
 * - analytics is off in Settings;
 * - the request comes from another site, or from a known bot;
 * - the visitor is signed in to the admin (your own visits don't count).
 */
const body = z.object({
  path: z.string().startsWith('/').max(300),
  referrer: z
    .string()
    .max(200)
    .regex(/^[a-z0-9.-]+$/i)
    .nullable()
    .optional(),
  device: z.enum(DEVICES).catch('other'),
});
const BOTS =
  /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|pingdom|monitor/i;
const none = () => new Response(null, { status: 204 });

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin) return none();
  if (BOTS.test(req.headers.get('user-agent') ?? '')) return none();
  if (/(^|;\s*)(__Secure-)?authjs\.session-token=/.test(req.headers.get('cookie') ?? ''))
    return none();

  let parsed;
  try {
    parsed = body.safeParse(JSON.parse((await req.text()).slice(0, 2000)));
  } catch {
    return none();
  }
  if (!parsed.success) return none();

  try {
    if (!(await getSiteSettings()).analyticsEnabled) return none();
    await connectDB();
    const { path, referrer, device } = parsed.data;
    await Visit.create({
      path: path.split(/[?#]/)[0],
      referrer: referrer?.toLowerCase() ?? null,
      device,
    });
  } catch (err) {
    console.error('[track]', err);
  }
  return none();
}
