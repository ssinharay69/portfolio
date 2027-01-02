import 'server-only';
import mongoose, { type Model, type Schema } from 'mongoose';

/**
 * Compile a model once per module load.
 * In dev, hot reload runs a model file again after you edit it. Reusing the model cached from
 * the first run would keep the OLD schema, and Mongoose silently drops fields it doesn't know
 * (that's how new fields "save" but vanish). So outside production, replace the cached model.
 */
export function defineModel<T>(name: string, schema: Schema): Model<T> {
  if (process.env.NODE_ENV !== 'production' && mongoose.models[name]) mongoose.deleteModel(name);
  return (mongoose.models[name] ?? mongoose.model(name, schema)) as unknown as Model<T>;
}
