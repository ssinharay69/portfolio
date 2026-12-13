import 'server-only';
import mongoose from 'mongoose';
import { serverEnv } from '@/lib/env';

/**
 * One shared MongoDB connection per server process.
 *
 * On Netlify each function instance (and in dev, each hot reload) may run this module
 * again, so the connection is kept on `globalThis` and reused instead of opening a new
 * pool on every request. A failed attempt is not cached, so the next request retries.
 */
type Cache = { conn: typeof mongoose | null; promise: Promise<typeof mongoose> | null };

const g = globalThis as typeof globalThis & { __devfolioMongo?: Cache };
const cache: Cache = (g.__devfolioMongo ??= { conn: null, promise: null });

export async function connectDB(): Promise<typeof mongoose> {
  if (cache.conn) return cache.conn;

  cache.promise ??= mongoose.connect(serverEnv().MONGODB_URI, {
    bufferCommands: false, // fail fast instead of queueing queries while disconnected
    maxPoolSize: 5, // small pool: serverless instances are many and short-lived
    serverSelectionTimeoutMS: 5000, // give up after 5s if the cluster can't be reached
    family: 4, // IPv4 only: Atlas over IPv6 stalls on some networks (see docs/mongodb-guide.md §11)
  });

  try {
    cache.conn = await cache.promise;
  } catch (err) {
    cache.promise = null;
    throw err;
  }
  return cache.conn;
}
