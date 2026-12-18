import 'server-only';
import { serverEnv } from '@/lib/env';
import type { MessageInput } from './schema';

/** Resend's shared test sender: works without your own domain, but only delivers to your Resend account's email. */
const TEST_SENDER = 'Devfolio <onboarding@resend.dev>';

/**
 * Email a new message to the site owner through Resend's HTTP API (no SDK needed).
 * Called only after the message is saved, so a failed email never loses a message.
 * Returns whether Resend accepted it; never throws.
 */
export async function emailOwner(
  msg: Omit<MessageInput, 'website'>,
  fallbackTo: string
): Promise<boolean> {
  const env = serverEnv();
  if (!env.RESEND_API_KEY) return false;
  const to = env.MESSAGES_TO ?? fallbackTo;
  if (!to) return false;
  try {
    const res = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${env.RESEND_API_KEY}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: env.MESSAGES_FROM || TEST_SENDER,
        to: [to],
        reply_to: msg.email, // "Reply" in your mail app answers the visitor directly
        subject: msg.subject
          ? `[devfolio] ${msg.subject}`
          : `[devfolio] ${msg.about}: message from ${msg.name}`,
        text: `${msg.text}\n\n— ${msg.name} <${msg.email}>\nabout: ${msg.about}${msg.subject ? `\nsubject: ${msg.subject}` : ''}\n\nSent from the terminal on your portfolio. It is also in /admin/messages.`,
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (!res.ok)
      console.error(
        '[messages] Resend refused the email',
        res.status,
        (await res.text()).slice(0, 300)
      );
    return res.ok;
  } catch (err) {
    console.error('[messages] Resend unreachable', err);
    return false;
  }
}
