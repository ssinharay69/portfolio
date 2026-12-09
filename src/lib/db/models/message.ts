import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

export const MESSAGE_TOPICS = ['hire', 'freelance', 'hello'] as const;

/** A message sent with the terminal's `message` command (Phase 6). */
const messageSchema = new Schema(
  {
    name: { type: String, required: true, maxlength: 120 },
    email: { type: String, required: true, maxlength: 200 },
    about: { type: String, enum: MESSAGE_TOPICS, required: true },
    text: { type: String, required: true, maxlength: 5000 },
    read: { type: Boolean, default: false, index: true },
    archived: { type: Boolean, default: false },
    emailed: { type: Boolean, default: false }, // did the notification email go out?
  },
  { timestamps: true, collection: 'messages' },
);

export type MessageDoc = InferSchemaType<typeof messageSchema>;
export const Message = (models.Message as Model<MessageDoc> | undefined) ?? model('Message', messageSchema);
