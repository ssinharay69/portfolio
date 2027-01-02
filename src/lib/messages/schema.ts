import { z } from 'zod';

export const MESSAGE_TOPICS = ['hire', 'freelance', 'hello'] as const;
export type MessageTopic = (typeof MESSAGE_TOPICS)[number];

/**
 * What the site's terminal sends to POST /api/messages.
 * `website` is a honeypot: a hidden field people never see, so anything in it came from a bot.
 */
export const messageInputSchema = z.object({
  name: z
    .string()
    .trim()
    .min(1, 'name: add your name')
    .max(120, 'name: keep it under 120 characters'),
  email: z.email('email: use an address like name@domain.com').trim().max(200),
  about: z.enum(MESSAGE_TOPICS, { error: 'about: type hire, freelance or hello' }),
  // Optional: the visitor's own subject line for the email. Empty means the default subject.
  subject: z
    .string()
    .transform((s) => s.replace(/\s+/g, ' ').trim()) // one line: no newlines in a mail header
    .pipe(z.string().max(100, 'subject: keep it under 100 characters'))
    .optional()
    .default(''),
  text: z
    .string()
    .trim()
    .min(10, 'message: write at least a sentence')
    .max(5000, 'message: keep it under 5000 characters'),
  website: z.string().max(500).optional().default(''),
});
export type MessageInput = z.infer<typeof messageInputSchema>;
