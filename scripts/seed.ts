/**
 * Fill an empty database with the starting content.
 *
 *   npm run seed                 local database (.env.development.local)
 *   npm run seed -- --prod       the database in .env.local (e.g. Atlas)
 *   npm run seed -- --reset      replace existing content (never touches messages, visits or tokens)
 */
import { loadEnvConfig } from '@next/env';
import type { Model } from 'mongoose';

const args = new Set(process.argv.slice(2));
const prod = args.has('--prod');
const reset = args.has('--reset');

// Load env files the same way Next.js does, before any module reads process.env.
loadEnvConfig(process.cwd(), !prod);

async function main() {
  const { connectDB } = await import('../src/lib/db/connect');
  const { Settings, Result, Experience, Education, Project, Command } = await import('../src/lib/db/models');
  const data = await import('./seed-data');

  const mongoose = await connectDB();
  const db = mongoose.connection.db?.databaseName;
  const host = mongoose.connection.host;
  console.log(`Connected to database "${db}" on ${host}`);

  // A loop over different models needs one common type. Mongoose still checks each row
  // against that model's real schema when inserting, so nothing invalid gets in.
  const asModel = (m: unknown) => m as Model<unknown>;
  const content: [string, Model<unknown>, unknown[]][] = [
    ['settings', asModel(Settings), [data.settings]],
    ['results', asModel(Result), data.results],
    ['experience', asModel(Experience), data.experience],
    ['education', asModel(Education), data.education],
    ['projects', asModel(Project), data.projects],
    ['commands', asModel(Command), data.commands],
  ];

  const counts = await Promise.all(content.map(([, model]) => model.estimatedDocumentCount()));
  const existing = content.filter((_, i) => counts[i] > 0).map(([name]) => name);
  if (existing.length && !reset) {
    console.error(`Not seeding: these collections already have content: ${existing.join(', ')}.\nUse --reset to replace content (messages, visits and tokens are never touched).`);
    process.exitCode = 1;
    return;
  }

  for (const [name, model, rows] of content) {
    if (reset) await model.deleteMany({});
    await model.syncIndexes(); // create the unique/order indexes declared in the schemas
    await model.insertMany(rows);
    console.log(`  ${name.padEnd(11)} ${rows.length}`);
  }
  console.log(reset ? 'Content replaced.' : 'Seeded.');
}

main()
  .catch((err) => {
    console.error(err instanceof Error ? err.message : err);
    process.exitCode = 1;
  })
  .finally(async () => {
    const mongoose = (await import('mongoose')).default;
    await mongoose.disconnect();
  });
