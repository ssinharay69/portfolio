/**
 * Fill an empty database with the site's content, from the newest scripts/content/<year>.json
 * (git-ignored; copy example.json to start one).
 *
 *   npm run seed                       local database (.env.development.local)
 *   npm run seed -- --prod             the database in .env.local (e.g. Atlas)
 *   npm run seed -- --file <path>      a different content file
 *   npm run seed -- --minimal          only name, email and the built-in terminal commands
 *   npm run seed -- --check            check the file and stop, without connecting
 *   npm run seed -- --reset            replace existing content, including edits made in the admin
 *                                      (never touches messages, visits, tokens or the uploaded resume)
 */
import { loadEnvConfig } from '@next/env';
import type { Model } from 'mongoose';
import { parseArgs } from 'node:util';
import { contentProblems, latestContentFile, minimalContent, readContent, toRows } from './content';

// Strict: a mistyped option stops the script instead of being ignored.
const { values: opts } = parseArgs({
  options: {
    prod: { type: 'boolean', default: false },
    reset: { type: 'boolean', default: false },
    minimal: { type: 'boolean', default: false },
    check: { type: 'boolean', default: false },
    file: { type: 'string' },
  },
});
const { prod, reset, minimal, check } = opts;

// Load env files the same way Next.js does, before any module reads process.env.
loadEnvConfig(process.cwd(), !prod);

async function main() {
  const file = opts.file ?? latestContentFile();
  const full = readContent(file);
  const problems = contentProblems(full);
  if (problems.length) throw new Error(`${file} has problems, nothing was written:\n${problems.map((p) => `- ${p}`).join('\n')}`);
  console.log(`Content: ${file}, updated ${full.updated}${minimal ? ' (minimal)' : ''}`);
  if (check) return;
  const data = toRows(minimal ? minimalContent(full) : full);

  const { connectDB } = await import('../src/lib/db/connect');
  const { Settings, Result, Experience, Skill, Education, Project, Command } = await import('../src/lib/db/models');

  const mongoose = await connectDB();
  const db = mongoose.connection.db?.databaseName;
  const host = mongoose.connection.host;
  console.log(`Connected to database "${db}" on ${host}`);

  // A loop over different models needs one common type. Mongoose still checks each row
  // against that model's real schema when inserting, so nothing invalid gets in.
  const asModel = (m: unknown) => m as Model<unknown>;
  const content: [string, Model<unknown>, unknown[]][] = [
    ['settings', asModel(Settings), data.settings],
    ['results', asModel(Result), data.results],
    ['experience', asModel(Experience), data.experience],
    ['skills', asModel(Skill), data.skills],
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

  // The uploaded resume stays in the files collection; keep the settings pointing at it.
  const old = reset ? await Settings.findOne({ key: 'site' }, { resumeKey: 1 }).lean() : null;
  if (old?.resumeKey) Object.assign(data.settings[0], { resumeKey: old.resumeKey });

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
