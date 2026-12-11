import 'server-only';
import { z } from 'zod';

/**
 * Server-side environment variables, checked once when first used.
 *
 * `server-only` makes the build fail if this file is ever imported by a Client Component,
 * so secrets like the database URI can't end up in the browser bundle.
 * Later phases add their keys here (Spotify, Netlify Blobs). Auth.js reads its own AUTH_* keys.
 */
/** An optional variable; an empty value (`KEY=`) counts as not set. */
const maybe = <T extends z.ZodType>(s: T) =>
  z.preprocess((v) => (v === '' ? undefined : v), s.optional());

const schema = z.object({
  MONGODB_URI: z
    .string({
      error:
        'MONGODB_URI is not set. Add it to .env.development.local (local) or .env.local / Netlify (Atlas).',
    })
    .regex(/^mongodb(\+srv)?:\/\//, 'MONGODB_URI must start with mongodb:// or mongodb+srv://'),
  // Messages (optional): without a Resend key, messages are still saved and shown in the admin, just not emailed.
  RESEND_API_KEY: maybe(z.string().startsWith('re_', 'RESEND_API_KEY should start with re_')),
  MESSAGES_TO: maybe(z.email('MESSAGES_TO must be an email address')), // defaults to the email in Profile
  MESSAGES_FROM: maybe(z.string()), // e.g. "Devfolio <hello@yourdomain.com>"; defaults to Resend's test sender
});

export type ServerEnv = z.infer<typeof schema>;

let cached: ServerEnv | undefined;

export function serverEnv(): ServerEnv {
  if (cached) return cached;
  const parsed = schema.safeParse(process.env);
  if (!parsed.success) {
    // List every problem at once, without printing any values.
    const problems = parsed.error.issues
      .map((i) => `- ${i.path.join('.')}: ${i.message}`)
      .join('\n');
    throw new Error(`Invalid server environment:\n${problems}`);
  }
  cached = parsed.data;
  return cached;
}
