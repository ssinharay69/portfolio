# Build plan

How the redesign gets built, in order. Each phase ends with something that works and can be reviewed. Each one lists the decisions (with the reason) and the concepts it uses, so every part can be explained.

Design source: `design-samples/blue-green.html` (site), `design-samples/projects.html` (all projects), `design-samples/admin.html` (admin), `docs/design-decisions.md`, `docs/admin-content-map.md`.

Checked against the installed versions: Next.js 16.2.6, next-auth 5.0.0-beta.30, Mongoose 8.19.3 (the Next docs ship in `node_modules/next/dist/docs`).

---

## The shape of the system

```
visitor ──> Netlify ──> Next.js app ──────────────> MongoDB Atlas
                        │  public pages (cached)        content, messages, visits
                        │  /admin (GitHub sign-in)
                        │  /api/now-playing ──────────> Spotify API
                        │  /api/messages ─────────────> Resend (email to you)
                        │  /api/track (visits)
                        └  /resume.pdf ───────────────> MongoDB (the PDF, files collection)
```

- **One app, one repo, one Netlify site.** Pages, admin and API routes are all Next.js; Netlify runs the server parts as functions.
- **The public site is read-heavy, the admin is write-light.** So public pages are cached and only refreshed when you save in the admin.

## Key decisions

| # | Decision | Why |
|---|---|---|
| 1 | **Server Components read MongoDB directly** for public pages (no internal API in between) | Fewer moving parts; data never ships to the browser except what's rendered |
| 2 | **Cache public data with `'use cache'` + `cacheTag('content')`**; admin saves call **`updateTag('content')`** | Pages are as fast as static ones, and your edit shows on the very next load. `updateTag` is the Server-Action-only way to expire a tag immediately (Next 16) |
| 3 | **Admin edits use Server Actions** (functions marked `'use server'`), validated with **zod** | No hand-written REST endpoints for the admin; the same zod schema checks input on the server |
| 4 | **Sign-in: NextAuth v5 + GitHub, only your account** (allowlist by GitHub user id in an env var) | No passwords to store or leak. The beta risk is kept small by using only the basic GitHub provider |
| 5 | **Two locks on the admin**: `proxy.ts` redirects signed-out visitors away from `/admin`, *and* every Server Action checks the session again | `proxy.ts` (formerly middleware) is a convenience; the check inside each action is the real lock, because actions can be called directly |
| 6 | **Route Handlers only for public endpoints** that browsers or other services call: `/api/messages`, `/api/track`, `/api/now-playing`, the Spotify callback | These need plain HTTP (POST from the terminal, beacons, OAuth redirects) |
| 7 | **Interactive parts are small Client Components** ("islands"): hero canvas, smoke, cursor, terminal, results counter, status bar | Everything else stays server-rendered, so the page works and is readable without JavaScript |
| 8 | **three.js is loaded lazily** (dynamic import) only for the hero | It's the heaviest dependency; text appears first, the mark a moment later |
| 9 | **Fonts via `next/font`** (Martian Mono for the site, Inter for the admin) | Self-hosted, no render-blocking Google Fonts `@import`, no layout shift |
| 10 | **Spotify: one refresh token stored in the database**, obtained once with a "Connect Spotify" button in the admin | It's your account only; the token lets the server ask Spotify what's playing without you signing in again |
| 11 | **Analytics: own, cookieless** — a tiny beacon posts `{path, referrer}`; the server stores device type (from the user agent), never the IP | No cookie banner, no third party, real numbers only |
| 12 | **Messages: saved first, emailed second** (Resend) | If the email fails, the message still exists in your inbox |
| 13 | **Resume PDF stored in MongoDB** (`files` collection), served at `/resume.pdf` | No extra account; the site's file system is read-only on Netlify. Chosen over Netlify Blobs in Phase 7 because Blobs can't run locally without Netlify's CLI, so it couldn't be tested before deploy; a resume is far below MongoDB's 16 MB document limit |
| 14 | **Old URLs keep working**: `/about` and `/contact` redirect to the homepage sections | Links already shared (LinkedIn, resumes) don't break |

## Data model (MongoDB collections)

| Collection | One document is | Notes |
|---|---|---|
| `settings` | the single site document | name, hero line, email, email subjects, socials, brand, location, SEO, description, spotify state, analytics on/off |
| `results` | one result row (`602ms`…) | value, was, caption, from, to, show, order |
| `experience` | one job | company, role, start, end, current, prefix, message, highlights[], tech, order |
| `education` | one degree | institution, years, degree, note |
| `projects` | one project | name, kind, stack, desc, tech, live, code, private, featured, archived, order |
| `commands` | one terminal command | name, help, output, builtIn, button, hidden, order |
| `messages` | one terminal message | name, email, about, text, read, archived, createdAt |
| `visits` | one page view | path, referrer host, device, date (no IP, no cookie) |
| `secrets` | the Spotify refresh token | kept apart from content so content reads never touch it |

The existing `src/lib/seed.json` plus the mock projects become a **seed script** that fills an empty database once.

## Phases

### Phase 2 — Foundation
**Builds:** env setup and checks, MongoDB connection, the models above, the seed script, a small data layer (`src/lib/data/*` — the only place that queries the DB), design tokens and fonts.
**Done when:** `npm run seed` fills Atlas; a test page shows the seeded data; lint, typecheck, build pass.
**Concepts:** environment variables and why secrets stay server-side · Mongoose schemas and models · connection caching in serverless · a data layer as a single doorway to the database.
**You do:** create the Atlas cluster and put `MONGODB_URI` in `.env.local` (I'll walk you through it).

### Phase 3 — Public site
**Builds:** the new homepage from sample E (header, hero, description and results, history, education, examples, know more terminal, footer, status bar shell, page-wide smoke), the all-projects page, redirects for `/about` and `/contact`, removal of the old cards/pages/components.
**Done when:** the site looks and behaves like the sample, reading everything from the DB; works without JavaScript (minus the animations); phone layout matches.
**Concepts:** Server vs Client Components · `'use cache'` and cache tags · passing server data into client islands · dynamic import · `next/font` · `prefers-reduced-motion` · progressive enhancement (the terminal's no-JS fallback).

### Phase 4 — Sign-in and admin shell
**Builds:** NextAuth with GitHub, the allowlist, `proxy.ts`, the admin layout (sidebar, top bar, save bar) from the admin sample, a sign-in page.
**Done when:** only your GitHub account reaches `/admin`; everyone else is redirected; signing out works.
**Concepts:** OAuth sign-in flow · sessions and JWTs · `proxy.ts` · why the second lock in every action matters.
**You do:** create a GitHub OAuth app (two URLs to paste; I'll give them).

### Phase 5 — Admin editors
**Builds:** Profile, About (description + results), Experience (with highlights), Education, Projects (featured, archive, order), Terminal commands — each saving with a Server Action and refreshing the site with `updateTag`.
**Done when:** every item in `docs/admin-content-map.md` can be changed in the admin and shows on the site on the next load.
**Concepts:** Server Actions · zod validation shared by form and server · `updateTag` (read-your-own-writes) · optimistic "unsaved changes" state · ordering lists.

### Phase 6 — Messages
**Builds:** `/api/messages` (validation, a hidden honeypot field against bots, a simple rate limit), saving to the DB, a Resend email to you, the admin Messages page, the unread count.
**Done when:** a message typed in the site's terminal appears in the admin and in your email.
**Concepts:** Route Handlers · spam defence without CAPTCHAs · "save first, notify second".
**You do:** create a Resend account and add the API key.

### Phase 7 — Resume and settings
**Builds:** PDF upload in Settings (stored in MongoDB), `/resume.pdf`, analytics on/off.
**Concepts:** file uploads with Server Actions · object storage · streaming a file response.

### Phase 8 — Now playing
**Builds:** "Connect Spotify" (OAuth with Spotify, token saved in `secrets`), `/api/now-playing` (currently playing → else recently played → else offline, cached ~15s), the real status bar.
**Done when:** the bar shows what you're actually playing, or the last track, or "spotify unreachable" — never sample data.
**Concepts:** OAuth refresh tokens · caching an external API · honest empty states.
**You do:** create a Spotify developer app (one redirect URL).

### Phase 9 — Analytics
**Builds:** the beacon, `/api/track`, device detection, the Dashboard numbers and charts (MongoDB aggregation by day, page, referrer, device).
**Done when:** the dashboard shows real visits after a few page loads, and nothing before.
**Concepts:** `navigator.sendBeacon` · aggregation pipelines · privacy by design.

### Phase 10 — Launch
**Builds:** metadata and link-preview image, 404 page, accessibility pass (keyboard, contrast, screen reader), performance pass (Lighthouse, three.js size), a few tests, Netlify env vars, deploy, check on a phone.
**Tests:** unit tests (Vitest) for the zod schemas, the terminal's command parser and the date/number formatters; end-to-end checks (Playwright) that the homepage renders and `/admin` redirects when signed out.
**Concepts:** what to test and why · deploy previews · environment variables in production.

## Things only you can do (and when)

| When | What |
|---|---|
| Phase 2 | Create a free MongoDB Atlas cluster; paste the connection string into `.env.local` and Netlify |
| Phase 3 | Confirm the real project list (which ones, live/code links) |
| Phase 4 | Create a GitHub OAuth app |
| Phase 6 | Create a Resend account (free tier) |
| Phase 8 | Create a Spotify developer app |
| Phase 10 | Add all secrets in Netlify's environment settings |

## Working agreement

- One branch per phase, from `main`; commit when you say so.
- Each phase ends with: what changed, the concepts used and where to find them (`file:line`), and real check results (lint, typecheck, build, browser).
- You learn when you choose to: ask "explain <part>" or "quiz me" at any point and I'll go deep on it.
