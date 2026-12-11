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
  text: z
    .string()
    .trim()
    .min(10, 'message: write at least a sentence')
    .max(5000, 'message: keep it under 5000 characters'),
  website: z.string().max(500).optional().default(''),
});
export type MessageInput = z.infer<typeof messageInputSchema>;
