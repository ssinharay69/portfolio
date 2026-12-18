import 'server-only';
import { serverEnv } from '@/lib/env';
import type { MessageInput } from './schema';

/** Resend's shared test sender: works without your own domain, but only delivers to your Resend account's email. */
const TEST_SENDER = 'Devfolio <onboarding@resend.dev>';

/** "Asha via Devfolio <hello@x.dev>": the visitor's name on the sender line, the address stays yours. */
export function senderFor(name: string, from: string): string {
  const m = /^\s*(?:"?([^"<]*?)"?\s*)?<([^>]+)>\s*$/.exec(from);
  const label = (m?.[1] || 'Devfolio').trim();
  const address = (m?.[2] ?? from).trim();
  const who = name.replace(/["<>\\\r\n]/g, '').trim().slice(0, 60);
  return `"${who ? `${who} via ${label}` : label}" <${address}>`;
}

const esc = (s: string) =>
  s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!);

/** A small, plain HTML email: monospace, dark header, the message, a reply button. */
export function messageHtml(msg: Omit<MessageInput, 'website'>): string {
  const subject = msg.subject || `${msg.about}: message from ${msg.name}`;
  const reply = `mailto:${encodeURIComponent(msg.email)}?subject=${encodeURIComponent(`Re: ${subject}`)}`;
  const row = (k: string, v: string) =>
    `<tr><td style="padding:2px 12px 2px 0;color:#6b7280">${k}</td><td style="padding:2px 0">${v}</td></tr>`;
  return `<!doctype html><html><body style="margin:0;padding:24px;background:#f4f4f5">
<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #e4e4e7;border-radius:8px;overflow:hidden;font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace;font-size:14px;color:#111827">
<div style="background:#05090b;color:#34d399;padding:12px 16px">visitor@devfolio:~$ message</div>
<div style="padding:16px">
<table style="border-collapse:collapse;margin-bottom:16px">
${row('from', `${esc(msg.name)} &lt;<a href="mailto:${esc(msg.email)}" style="color:#0e7490">${esc(msg.email)}</a>&gt;`)}
${row('about', esc(msg.about))}
${msg.subject ? row('subject', esc(msg.subject)) : ''}
</table>
<div style="white-space:pre-wrap;line-height:1.55;border-left:3px solid #34d399;padding-left:12px">${esc(msg.text)}</div>
<p style="margin:20px 0 0"><a href="${reply}" style="display:inline-block;background:#05090b;color:#34d399;text-decoration:none;padding:8px 14px;border-radius:6px">reply to ${esc(msg.name)}</a></p>
</div>
<div style="padding:10px 16px;border-top:1px solid #e4e4e7;color:#6b7280;font-size:12px">Sent from the terminal on your portfolio. Also in /admin/messages.</div>
</div></body></html>`;
}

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
        from: senderFor(msg.name, env.MESSAGES_FROM || TEST_SENDER),
        to: [to],
        reply_to: msg.email, // "Reply" in your mail app answers the visitor directly
        subject: msg.subject
          ? `[devfolio] ${msg.subject}`
          : `[devfolio] ${msg.about}: message from ${msg.name}`,
        text: `${msg.text}\n\n— ${msg.name} <${msg.email}>\nabout: ${msg.about}${msg.subject ? `\nsubject: ${msg.subject}` : ''}\n\nSent from the terminal on your portfolio. It is also in /admin/messages.`,
        html: messageHtml(msg),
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
