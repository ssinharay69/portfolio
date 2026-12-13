import { createHash } from 'node:crypto';
import { connectDB } from '@/lib/db/connect';
import { Message, Settings } from '@/lib/db/models';
import { emailOwner } from '@/lib/messages/notify';
import { messageInputSchema } from '@/lib/messages/schema';

/**
 * POST /api/messages: the terminal's `message` command sends here.
 *
 * Spam defence without a CAPTCHA:
 * - a honeypot field (`website`) that people never see; if it's filled, pretend success and save nothing;
 * - a rate limit: 3 messages per sender per 10 minutes, 40 per hour for the whole site;
 * - requests from other sites are refused (Origin must match).
 *
 * Save first, notify second: the message is stored before the email is attempted,
 * so a Resend outage or a missing key never loses a message.
 */
const PER_SENDER = { max: 3, minutes: 10 };
const SITE_WIDE = { max: 40, minutes: 60 };

const json = (body: unknown, status: number) =>
  Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });
const since = (minutes: number) => new Date(Date.now() - minutes * 60_000);

function senderHash(req: Request) {
  // Netlify sets x-nf-client-connection-ip; elsewhere the first x-forwarded-for entry is the client
  const ip =
    req.headers.get('x-nf-client-connection-ip') ??
    req.headers.get('x-forwarded-for')?.split(',')[0]?.trim() ??
    'unknown';
  return createHash('sha256')
    .update(`${ip}|${process.env.AUTH_SECRET ?? ''}`)
    .digest('hex')
    .slice(0, 32);
}

export async function POST(req: Request) {
  const origin = req.headers.get('origin');
  if (origin && origin !== new URL(req.url).origin)
    return json({ ok: false, error: 'Messages can only be sent from this site.' }, 403);

  const raw = await req.text();
  if (raw.length > 12_000) return json({ ok: false, error: 'That message is too long.' }, 413);
  let body: unknown;
  try {
    body = JSON.parse(raw);
  } catch {
    return json({ ok: false, error: 'Could not read the message.' }, 400);
  }

  const parsed = messageInputSchema.safeParse(body);
  if (!parsed.success)
    return json(
      { ok: false, error: parsed.error.issues[0]?.message ?? 'Some fields need fixing.' },
      400
    );
  const { website, ...msg } = parsed.data;
  if (website) return json({ ok: true }, 201); // honeypot: a bot filled the hidden field

  try {
    await connectDB();
    const ipHash = senderHash(req);
    const [mine, all] = await Promise.all([
      Message.countDocuments({ ipHash, createdAt: { $gte: since(PER_SENDER.minutes) } }),
      Message.countDocuments({ createdAt: { $gte: since(SITE_WIDE.minutes) } }),
    ]);
    if (mine >= PER_SENDER.max || all >= SITE_WIDE.max) {
      return json(
        { ok: false, error: 'Too many messages right now. Try again later, or email me.' },
        429
      );
    }

    const saved = await Message.create({ ...msg, ipHash }); // 1. save
    const owner = await Settings.findOne({ key: 'site' }, { email: 1 }).lean();
    const emailed = await emailOwner(msg, owner?.email ?? ''); // 2. notify
    if (emailed) await Message.updateOne({ _id: saved._id }, { $set: { emailed: true } });
    return json({ ok: true }, 201);
  } catch (err) {
    console.error('[messages] could not save', err);
    return json({ ok: false, error: 'The message could not be saved.' }, 503);
  }
}
