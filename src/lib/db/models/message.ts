import 'server-only';
import { Schema, type InferSchemaType } from 'mongoose';
import { defineModel } from './define';

import { MESSAGE_TOPICS } from '@/lib/messages/schema';

export { MESSAGE_TOPICS };

/** A message sent with the terminal's `message` command. */
const messageSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, maxlength: 200 },
    about: { type: String, enum: MESSAGE_TOPICS, required: true },
    subject: { type: String, default: '', maxlength: 100 }, // visitor's own subject line, '' if skipped
    text: { type: String, required: true, maxlength: 5000 },
    read: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false },
    emailed: { type: Boolean, default: false }, // did the notification email go out?
    // sha256 of the sender's IP + AUTH_SECRET: lets the rate limit count repeat senders without storing the IP itself
    ipHash: { type: String, default: null, index: true },
  },
  { timestamps: true, collection: 'messages' }
);

export type MessageDoc = InferSchemaType<typeof messageSchema>;
export const Message = defineModel<MessageDoc>('Message', messageSchema);
