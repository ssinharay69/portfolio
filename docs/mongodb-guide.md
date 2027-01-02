# MongoDB, end to end (for this portfolio)

Read top to bottom once; after that, jump by heading. Every section ends with where it shows up in this repo.

---

## 1. Set up Atlas for this project (do this first, ~15 minutes)

Your old cluster address (in `.env.local`) no longer exists: public DNS returns `NXDOMAIN` for it (checked 2026-12-09). Your Atlas account and project are likely still there, so reuse them.

1. Sign in at <https://cloud.mongodb.com>.
2. Open your project → **Clusters**.
   - **A cluster is listed** → use it (skip to step 4).
   - **No cluster** → **Create** → **M0 (Free)** → provider AWS, region **Mumbai (ap-south-1)** (closest to you) → name it `devfolio` → Create.
3. Wait until it shows a green dot (1–3 minutes).
4. **Database Access** → **Add New Database User**:
   - Authentication: Password. Username `devfolio-app`. Click **Autogenerate Secure Password** and copy it.
   - Privileges: **Read and write to any database** (or, stricter: "Specific privileges" → `readWrite` on database `devfolio`).
5. **Network Access** → **Add IP Address**:
   - For your laptop: **Add Current IP Address**.
   - For Netlify (later, Phase 10): `0.0.0.0/0` ("allow from anywhere"). Netlify functions have no fixed IP, so this is required; the password is what protects the database.
6. **Clusters** → **Connect** → **Drivers** → copy the string. It looks like
   `mongodb+srv://devfolio-app:<db_password>@devfolio.xxxxx.mongodb.net/?retryWrites=true&w=majority&appName=devfolio`
7. Make it yours:
   - replace `<db_password>` with the password from step 4,
   - add the database name after `.net/`: `...mongodb.net/devfolio?retryWrites=...`
8. Open `.env.local` and replace the old line: `MONGODB_URI=` + that string. Save. (Never commit this file; `.gitignore` already blocks it.)
9. Fill it: `npm run seed -- --prod`. Expected output: `Connected to database "devfolio" on …` then the six counts.
10. Look at it: Atlas → **Browse Collections** → database `devfolio`.

Local development keeps using the local database (`.env.development.local`); Atlas is for the real site.

---

## 2. The core ideas

| Term | Meaning | In this project |
|---|---|---|
| **Document** | One record, stored as BSON (binary JSON): fields, arrays, nested objects | one job, one project, the site settings |
| **Collection** | A group of documents, like a table, but documents don't have to share a shape | `projects`, `experience`, `messages`… |
| **Database** | A group of collections | `devfolio_dev` locally, `devfolio` on Atlas |
| **Cluster** | The servers that run your databases (Atlas runs 3 copies for safety) | your M0 cluster |
| **`_id`** | Every document's unique key; by default an **ObjectId** (12 bytes: time + random) | turned into a string `id` by the data layer |
| **Index** | A sorted lookup structure that makes queries fast and can enforce uniqueness | `projects.name` is unique; `order`, `featured`, `archived` are indexed |

**MongoDB vs. a SQL database:** no fixed tables, no joins by default. You store data the way the page reads it. Example: a job's `highlights` live *inside* the job document as an array, not in a separate table, because they're always read together.

**Schema:** MongoDB itself accepts any shape. **Mongoose** adds a schema in the app, so bad data is rejected before it's saved.

---

## 3. Atlas: what you're actually using

- **Organisation → Project → Cluster.** Users and network rules are set per project.
- **M0 free tier:** 512 MB storage, shared hardware, no backups you can restore yourself, one free cluster per project. Plenty for a portfolio (this site's content is a few KB).
- **`mongodb+srv://`:** the `+srv` means "look up the actual server addresses in DNS". That's why a deleted cluster fails with `ENOTFOUND` / `NXDOMAIN` before any password is checked.
- **Replica set:** your data is kept on 3 servers. If one fails, another takes over; `retryWrites=true` in the string lets the driver retry a write during that switch.
- **Two locks:** a database user (password) **and** the network access list. A connection needs both.

---

## 4. How the app talks to MongoDB

```
page ──> src/lib/data (getProjects…) ──> Mongoose model ──> driver ──> connection pool ──> Atlas
```

- **Driver:** the official `mongodb` package. It keeps a **connection pool** (a few open connections reused by many requests).
- **Mongoose:** sits on the driver and adds schemas, validation, defaults, timestamps and a nicer query API.
- **Serverless twist:** on Netlify each function instance can start fresh. If every request opened a new pool, Atlas's connection limit (500 on M0) would fill up. So the connection is created once per instance and reused.

**In this repo:**
- `src/lib/env.ts` checks `MONGODB_URI` exists and starts with `mongodb://` or `mongodb+srv://`.
- `src/lib/db/connect.ts:20` opens the pool only if none exists (`??=`) and keeps it on `globalThis`; `maxPoolSize: 5`; gives up after 5 s if the cluster can't be reached; line 29 forgets a failed attempt so the next request retries.

---

## 5. Schemas and models (Mongoose)

A **schema** declares fields, types and rules. A **model** is the schema bound to a collection, with methods to query it.

```ts
// src/lib/db/models/project.ts (shortened)
const projectSchema = new Schema({
  name: { type: String, required: true, unique: true, match: /^[a-z0-9]+(?:-[a-z0-9]+)*$/ },
  kind: { type: String, enum: ['work', 'side', 'college'], required: true },
  featured: { type: Boolean, default: false, index: true },
  order: { type: Number, required: true, index: true },
}, { timestamps: true, collection: 'projects' });

export type ProjectDoc = InferSchemaType<typeof projectSchema>;   // TS type generated from the schema
export const Project = (models.Project as Model<ProjectDoc> | undefined) ?? model('Project', projectSchema);
```

| Option | What it does |
|---|---|
| `required` | save fails if missing |
| `default` | filled in when missing |
| `enum` | only these values allowed |
| `match` | must match this pattern |
| `unique: true` | creates a unique index (enforced by MongoDB, not Mongoose) |
| `index: true` | creates a normal index for faster filtering/sorting |
| `timestamps: true` | adds `createdAt` and `updatedAt`, kept up to date automatically |
| `collection` | the exact collection name (otherwise Mongoose pluralises the model name) |

The `models.Project ?? model(...)` line: in development, hot reload re-runs this file, and creating the same model twice throws. So it reuses the existing one.

---

## 6. Reading and writing (CRUD)

| Task | Mongoose | mongosh (shell) |
|---|---|---|
| Create | `Project.create({ name: 'x', kind: 'side', order: 10 })` | `db.projects.insertOne({...})` |
| Read many | `Project.find({ featured: true }).sort({ order: 1 }).lean()` | `db.projects.find({ featured: true }).sort({ order: 1 })` |
| Read one | `Settings.findOne({ key: 'site' }).lean()` | `db.settings.findOne({ key: 'site' })` |
| Update | `Project.updateOne({ name: 'x' }, { $set: { featured: true } })` | same with `db.projects.updateOne` |
| Delete | `Project.deleteOne({ name: 'x' })` | `db.projects.deleteOne({ name: 'x' })` |
| Count | `Project.countDocuments({ archived: false })` | `db.projects.countDocuments({...})` |

- **Filters** are objects: `{ featured: true, archived: false }` means "both".
- **Operators** start with `$`: `$set` (change fields), `$push` (add to an array), `$in` (one of these values), `$gt` (greater than).
- **`.lean()`** returns plain objects instead of full Mongoose documents: faster, and safe to pass to React. The data layer always uses it.
- **Validation runs on `create`/`save`.** For updates (Phase 5 admin), pass `{ runValidators: true }`.

**In this repo:** `src/lib/data/index.ts` — `getProjects()` at line 85 builds the filter, sorts by `order`, uses `.lean()`, then maps each field explicitly (line 99 drops links for private projects).

---

## 7. Indexes

Without an index, MongoDB reads every document to answer a query. With one, it jumps straight to the matches.

- Indexes are declared in the schemas (`index: true`, `unique: true`).
- `npm run seed` calls `syncIndexes()` so they exist (`scripts/seed.ts:50`).
- See them: `mongosh devfolio_dev --eval 'db.projects.getIndexes()'`.
- Unique index = a hard rule: two projects can't both be called `expense-master`, even if the app has a bug.

---

## 8. Aggregation (used in Phase 9)

An aggregation is a pipeline of steps over a collection. The analytics dashboard will use one like:

```js
db.visits.aggregate([
  { $match: { at: { $gte: thirtyDaysAgo } } },                            // only the last 30 days
  { $group: { _id: { $dateToString: { format: '%Y-%m-%d', date: '$at' } }, visits: { $sum: 1 } } },
  { $sort: { _id: 1 } },                                                  // by day
])
```

Each stage passes its output to the next: filter → group and count → sort.

---

## 9. Seeding and day-to-day operations

| Want to | Run |
|---|---|
| Fill the empty local database | `npm run seed` |
| Start local content over | `npm run seed -- --reset` (never touches messages, visits, tokens) |
| Fill Atlas | `npm run seed -- --prod` |
| Look around locally | `mongosh devfolio_dev`, then `show collections`, `db.projects.find().limit(2)` |
| A visual tool | MongoDB Compass (desktop app); connect with the same URI |
| Back up | `mongodump --uri "$MONGODB_URI" --out backup/` (keep the folder out of git) |
| Restore | `mongorestore --uri "$MONGODB_URI" backup/` |

The seed loads the `.env*` files the same way Next.js does *before* it imports the database code (`scripts/seed.ts:16`), because the env check reads `MONGODB_URI` when the connection starts.

---

## 10. Security checklist

- The URI contains a password: it lives only in `.env.local` (git-ignored) and in Netlify's environment settings.
- Every database file starts with `import 'server-only'`, so the build fails if one is ever bundled for the browser.
- The data layer returns only named fields; secrets (Spotify token, Phase 8) live in their own `secrets` collection that content queries never read.
- The app's database user has only `readWrite`, not admin rights.
- Network access `0.0.0.0/0` is needed for Netlify; keep the password long and random.
- Never build a query from raw user input as an object (e.g. `find(req.body)`): a visitor could send `{ "$ne": null }`. The admin's Server Actions (Phase 5) validate with zod first.

---

## 11. Troubleshooting

| Error | Meaning | Fix |
|---|---|---|
| `querySrv ENOTFOUND` / `NXDOMAIN` | the cluster address doesn't exist | wrong or deleted cluster: copy a fresh string from Atlas → Connect |
| `bad auth : authentication failed` | wrong username or password | reset the user's password in Database Access; URL-encode special characters |
| `Server selection timed out after 5000 ms` | address found, but you're not allowed in | add your IP in Network Access (or 0.0.0.0/0) |
| `E11000 duplicate key error` | a unique index blocked a duplicate | choose a different value (e.g. project name) |
| `No site settings in the database` | the database is empty | `npm run seed` (or `-- --prod`) |
| `Socket 'secureConnect' timed out`, or connecting takes 15–40s | the driver tried IPv6 first and that path stalls (your network or the Network Access list only works over IPv4) | `family: 4` in the connect options (already set in `src/lib/db/connect.ts`) |
| Data lands in a database called `test` | the URI has nothing between `.mongodb.net/` and `?` | put the database name there: `…mongodb.net/devfolio?…` |

**Found the hard way (2026-12-10):** the restarted cluster resolved and every server accepted TLS, yet logins hung. Forcing IPv4 made them connect in ~400 ms, 3 of 3. Debug order that found it: DNS (`dig SRV _mongodb._tcp.<host>`) → TLS (`openssl s_client -connect <server>:27017`) → driver login → same login with `family: 4`.

---

## 12. Map of the code

| File | Role |
|---|---|
| `src/lib/env.ts` | checks `MONGODB_URI` |
| `src/lib/db/connect.ts` | one shared connection |
| `src/lib/db/models/*.ts` | the 9 collections |
| `src/lib/data/index.ts` | the only reader for pages |
| `src/lib/data/types.ts` | what pages receive |
| `scripts/seed.ts`, `scripts/content/<year>.json` | fill an empty database |
| `src/app/dev/data/page.tsx` | development check page (`/dev/data`) |
| `.env.development.local` | local database URI (not committed) |
| `.env.local` | Atlas URI (not committed) |
