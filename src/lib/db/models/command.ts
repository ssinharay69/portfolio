import 'server-only';
import { Schema, model, models, type InferSchemaType, type Model } from 'mongoose';

/** The behaviour of these lives in code; the admin can only change their help text and button. */
export const BUILT_IN_COMMANDS = ['help', 'clear', 'email', 'resume', 'projects', 'message'] as const;

/** One KNOW MORE terminal command. Custom commands print `output` (one line per line; [label](url) = link). */
const commandSchema = new Schema(
  {
    name: { type: String, required: true, unique: true, match: /^[a-z][a-z0-9-]*$/ },
    help: { type: String, default: '', maxlength: 60 },
    output: { type: String, default: '' },
    builtIn: { type: Boolean, default: false },
    showButton: { type: Boolean, default: false },
    hidden: { type: Boolean, default: false },
    order: { type: Number, required: true, index: true },
  },
  { timestamps: true, collection: 'commands' },
);

export type CommandDoc = InferSchemaType<typeof commandSchema>;
export const Command = (models.Command as Model<CommandDoc> | undefined) ?? model('Command', commandSchema);
