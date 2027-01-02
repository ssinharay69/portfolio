# Portfolio audit — 2026-11-23

Branch: `redesign/audit` (cut from `main` at `b7122f2`). Read-only audit: no source files were changed on this branch.

## Summary

- **Lint, typecheck and build all pass** (run on this branch, results below).
- **The admin and its write APIs are open to anyone.** There is no auth middleware or NextAuth config. `/admin/*` returns 200 without signing in, and `POST/PUT/PATCH/DELETE /api/projects` have no auth check.
- **Almost nothing on the public site comes from the database.** Projects come from `src/lib/mock/Project.js`. About, skills, experience, education, contact details, hero and footer copy are hard-coded in components.
- **The About page shows placeholder work experience** ("Tech Solutions Inc.", New York; "Innovatech Labs", San Francisco). Your real experience (HashedIn by Deloitte, The Digital Group, Kreeti Technologies) is in `src/lib/seed.json`, which no code reads.
- **The admin is mostly a mock-up.** Dashboard numbers are hard-coded, Save buttons do nothing, and "Add Project" only logs to the console.
- **The contact form does not send anything.** It logs to the console and tells the visitor the message is "queued locally".
- **The email link is misspelled** in the footer and the contact page (the `mailto:` address is missing an "n" in "sayantan"). Visitors who click it email the wrong address.
- **The MongoDB host in `.env.local` no longer resolves** (DNS `querySrv ENOTFOUND`). Locally, `GET /api/projects` returns a 500 with a non-JSON body.
- **The "generic" design critique holds up** (details in Visual findings): four font families, six animated blurred blobs, gradient name, animated gradient subtitle, pill badge, three identical icon cards, double rows of badges on project cards, and the same heading-plus-grid rhythm in every section.
- **None of the signature features exist yet**: Spotify is an empty stub, and there is no cursor, ASCII art, music-reactive detail or analytics.

## Routes and content map

| Route | Type | What it shows | Where the content comes from |
|---|---|---|---|
| `/` | static | Hero, Tech Stack marquee, "What I Do" (3 cards), Featured Projects (first 3) | Hero: hard-coded (`HeroSection.tsx`). Marquee: hard-coded icon list (`SkillsCarousel.tsx`). What I Do: hard-coded. Projects: `lib/mock/Project.js` |
| `/about` | static | Bio, tech stack (8 skills with progress bars), work experience (2), education (1) | All hard-coded in `about/_components/*.tsx`. Experience is placeholder data |
| `/projects` | static (client) | 2-column grid, 4 per page, numbered pagination | `lib/mock/Project.js` (10 projects) |
| `/projects/[slug]` | dynamic | Title, tags, links, overview, "Project Snapshot" placeholder text, tech stack, prev/next | `lib/mock/Project.js` via `lib/mock/project-utils.ts`. The snapshot paragraph is hard-coded filler ("Add screenshots here once assets are ready") |
| `/contact` | static (client) | Form, email, phone, address, GitHub, LinkedIn | Hard-coded in `ContactInfo.tsx`. The form does not submit anywhere |
| Footer (all site pages) | — | Tagline, CTA, nav links, socials | Hard-coded in `FooterSection.tsx` |
| Navbar | — | "<Devfolio />" wordmark, 4 links | Hard-coded |
| `<head>` | — | Title "Devfolio", generic description | Hard-coded in `app/layout.tsx` |
| `/admin` | static | Welcome text, 4 stat cards, "Activity graph placeholder" | Hard-coded numbers (12, 30, 4, 8) |
| `/admin/about` | static | Name, tagline, bio form | `defaultValue`s only; Save does nothing |
| `/admin/projects` | static | Active/Archived tabs, rows, Add Project modal | Reads `GET /api/projects` (MongoDB). Add only calls `console.log` |
| `/admin/skills` | static | 4 hard-coded skills, a "Click me" modal trigger | Hard-coded; no persistence |
| `/admin/settings` | static | Profile, social links, Dark Mode switch | `defaultValue`s only. The links don't match the real ones (e.g. `github.com/sayantan-dev`) |
| `/api/projects` | dynamic | GET (paged), POST, PUT, PATCH, DELETE | MongoDB `Project` model. No auth on any method |
| `src/app/admin/_projects/` | not routed | Older projects page (underscore folder = private) | Dead code, including a modal titled "helo" |

**Models defined but not used by any route:** `User`, `Skills`, `Experience`, `Education` (`src/lib/models`). Only `Project` is wired to an API.

## Non-editable content

Everything below is in code. None of it can be edited from `/admin` today:

- Hero: role badge, name, headline, paragraph, CTA labels.
- Tech Stack marquee icon list and section headings or subheadings on every section.
- "What I Do" cards.
- Featured projects selection (first 3 of the mock file).
- All projects and project detail content (mock file, not the DB).
- About bio (two paragraphs), skills and proficiency levels, work experience, education.
- Contact: email, phone, address, social links, form copy.
- Footer: tagline, paragraph, links, socials.
- Navbar wordmark and links.
- Page titles and subtitles (`PageHeading` props on each page).
- SEO metadata (title, description), favicon, OG tags (none exist).
- Theme colours and fonts (`globals.css`).

## Component inventory

**Counts:** 15 `components/site`+`admin` files, 19 `components/ui` (shadcn-style) primitives, 10 admin `_components`, 14 site `_components`.

**Duplicates or near-duplicates (same name, different code):**
| Name | Copies |
|---|---|
| `ProjectRow` | `admin/_components/ProjectRow.tsx` (51 lines), `admin/projects/_components/ProjectRow.tsx` (163 lines) |
| `SkillCard` | `about/_components/SkillCard.tsx` (site), `admin/_components/SkillCard.tsx` (admin) |
| `PaginationControls` | `components/site/` (98 lines), `components/admin/` (41 lines) |
| `PageHeading` | `(more_details)/_components/PageHeading.tsx`, `admin/_components/PageHeading.tsx` |
| `Header` | `admin/_components/Header.tsx`, `admin/projects/_components/Header.tsx` (**empty file, 0 lines**) |
| Badges | `TechnologyBadge`, `TextBadge`, `ui/badge` — three badge components |

**Unused (no imports found):** `Bottombar`, both `Header`s, `ProjectsTable`, `SpotifyNowPlaying` (empty), `SocialLinks`, `ui/separator`, `ui/table`. `ProjectModal` is only used by the unrouted `_projects` page.

**Card-style components:** `ProjectCard` (2 variants), `FeatureCard`, `ExperienceCard` (also used for education), site `SkillCard`, admin `SkillCard`, `ui/card`, plus `card-aesthetic` utility. Card-like markup (`card-aesthetic`, `<Card`, `rounded-xl/2xl border`) appears **52 times in 10 files**.

**Pattern counts in `src/` (grep, occurrences / files):**
| Pattern | Hits | Files |
|---|---|---|
| Font families loaded | 4 (Outfit, Inter, Space Grotesk, JetBrains Mono) via one Google Fonts `@import` | `globals.css` |
| Font families computed on the home page (browser check) | Inter, JetBrains Mono, Outfit, Space Grotesk, plus `ui-sans-serif` | — |
| Gradient backgrounds (`bg-gradient`, `linear-/radial-gradient`) | 10 | 7 |
| Gradient text (`text-transparent-gradient`, `AnimatedGradientText`, `bg-clip-text`) | 12 | 5 |
| Blur blobs (`blur-3xl`/`blur-[..]`) | 4 | 3 |
| `backdrop-blur` | 10 | 9 |
| `rounded-full` (pills, icon circles) | 12 | 9 |
| `Badge` references | 55 | 11 |
| framer-motion animations (`motion.` / `whileInView`) | 54 | 17 |

## Visual findings

Captured with the in-app browser against `next start` on this branch. Coverage:
- **1440px:** home, about, projects, contact and project detail.
- **768px:** projects and the admin dashboard.
- **390px:** home and contact.

**Not captured:** 1280px; every route at every width; admin pages other than the dashboard. The browser pane was hidden while capturing, which slows animations, so some shots caught content mid-fade. Screenshots were not saved into the repo (only this file and `CLAUDE.md` were allowed).

What reads as generic or heavy:
- **Hero:** pill badge "Full Stack Developer", gradient-filled name, then an animated two-colour gradient headline ("Building Digital Experiences That Matter"), a generic paragraph, two equal-weight buttons. Every element staggers in with the same `opacity 0 → 1, y 20 → 0`.
- **Hero is invisible until JavaScript runs.** The server-rendered `<h1>` has `style="opacity:0;transform:translateY(20px)"`. With slow hydration or no JS, the name doesn't show.
- **Background:** six animated 38vmax blurred colour blobs plus a full-screen `backdrop-blur-[96px]` layer behind every page. That's expensive on low-end devices and it's the "AI-gradient" look.
- **Section rhythm:** every home section is the same green `SectionHeading` + grey subheading + grid, with alternating `bg-surface` bands. On mobile the home page is ~5,180px tall.
- **"What I Do":** three identical icon cards ("Clean Code", "Modern Stack", "Performance") with one-line clichés.
- **Tech Stack:** an infinite logo marquee, the most common portfolio pattern.
- **Project cards:** title, tag pills, *then* a second row of technology pills, then description, then "View project →". Two rows of badges per card, and in the feature variant a "Technologies:" label above them.
- **Contact:** boxes inside boxes, an icon in a green circle on every heading and every row, and repeated header blocks ("Contact information", "Socials" with the same icon).
- **Project detail:** card grid with a gradient "Project Snapshot" box that contains placeholder text instead of content.
- **About:** progress bars for skill level (Beginner→Expert as 25–100%), which reviewers often read negatively.
- **Branding:** "<Devfolio />" wordmark and "Devfolio" page title. Your name is not the brand.
- **Admin:** stat cards in four colours with placeholder numbers, and an "Activity graph placeholder" panel.
- No horizontal overflow at 390px on home or contact (`scrollWidth` = 390).

## Safety

- `.gitignore` has `.env*` with `!.env.example`. Only `.env.example` is tracked, and no other `.env` file appears anywhere in git history.
- `.env.local` (not tracked) defines `NEXT_PUBLIC_BASE_URL`, `MONGODB_URI`, `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, and commented `ADMIN_EMAIL`/`ADMIN_PASSWORD`. Values were not printed.
- No MongoDB connection strings in tracked files.
- `src/lib/seed.json` (tracked) contains your email and a `passwordHash` field. The hash is a 17-character placeholder, not a real bcrypt hash. No code reads this file.
- **next-auth `5.0.0-beta.30`** is installed but not imported anywhere. It's a pre-release version and has no auth flow in place. `bcryptjs` and `jsonwebtoken` are also installed and unused.
- **Unauthenticated admin and write API** (see Summary). Anyone who finds `/api/projects` can create, edit or delete projects once the DB is reachable.
- `GET /api/projects` calls `connectDB()` outside its `try`, so a DB failure throws and returns a 500 with a non-JSON body.
- The contact page publishes your phone number. That's a privacy choice to confirm, not a bug.

## Baseline results

Run on `redesign/audit` @ `b7122f2`, Node 24.8.0, npm 11.6.0.

| Command | Result |
|---|---|
| `npm run lint` | exit 0, no output |
| `npm run typecheck` | exit 0, no errors |
| `npm run build` | exit 0. Compiled in 20.5s; 13 pages; `/api/projects` and `/projects/[slug]` dynamic, everything else static |
| `next start` + `GET /api/projects` | **500.** Server log: `querySrv ENOTFOUND` for the Atlas SRV host in `.env.local` |
| `GET /admin/projects` without sign-in | 200 |

No automated tests exist (0 test files).

## Tech-debt (prioritised)

Score = (Impact + Risk) × (6 − Effort), each 1–5. Highest score first: 2, 3, 1, 6, 4, 11, 10, 8, 9, 5, 7, 12, 13 (#5 scores low only because it's large; it's still required for the admin goal).

| # | Item | Type | I | R | E | Score |
|---|---|---|---|---|---|---|
| 1 | No auth on `/admin` and on project write APIs | Architecture/security | 4 | 5 | 2 | 36 |
| 2 | Placeholder experience on About; real data unused in `seed.json` | Content | 5 | 5 | 1 | 50 |
| 3 | Misspelled contact email (footer, contact page) | Content | 5 | 4 | 1 | 45 |
| 4 | Contact form sends nothing but tells users it did | Code | 4 | 4 | 2 | 32 |
| 5 | Public site reads mock files, not the DB; admin can't edit anything | Architecture | 5 | 3 | 4 | 16 |
| 6 | DB host unreachable; GET throws outside `try` | Infra/code | 3 | 4 | 1 | 35 |
| 7 | Duplicate/unused components and empty file | Code | 2 | 1 | 1 | 15 |
| 8 | Unused deps: next-auth, bcryptjs, jsonwebtoken, react-tsparticles, tsparticles-slim, tailwind-animate, tailwindcss-animate; both `motion` and `framer-motion` | Dependency | 2 | 2 | 1 | 20 |
| 9 | 12 project image paths point to files that don't exist in `public/` | Content | 2 | 2 | 1 | 20 |
| 10 | Four web fonts loaded through a render-blocking CSS `@import` (not `next/font`) | Performance | 3 | 2 | 1 | 25 |
| 11 | Hero hidden until hydration (SSR `opacity:0`) | Performance/a11y | 3 | 3 | 1 | 30 |
| 12 | No tests at all | Test | 2 | 3 | 3 | 15 |
| 13 | `portfolio-mongodb-admin.plan.md` (old Next 15 plan) and `public/icons/SpotifyIcon.tsx` (TSX inside `public/`) | Docs/code | 1 | 1 | 1 | 10 |

Quick wins (do first, low effort): 2, 3, 6, 11, 10, 8, 9. These fit alongside redesign work.

## Gaps vs your goals

| Goal | Today | Gap |
|---|---|---|
| Minimal, personal, non-generic design | Dark emerald, blobs, gradients, cards, 4 fonts | Full visual direction needed. Most components get replaced, not restyled |
| Spotify now-playing | `SpotifyNowPlaying.tsx` renders an empty div; nothing imports it; no API route or tokens | Needs OAuth refresh-token flow, a server route, caching, and an honest "not playing / offline" state |
| Context-aware cursor | None | Needs design plus a reduced-motion and touch fallback |
| Subtle music-reactive details | None | Depends on Spotify data. Real audio analysis isn't available from the now-playing API, so this would be driven by metadata (e.g. tempo if available, or just play/pause state), not a fake visualiser |
| ASCII art | None | Design and a component; must stay accessible (`aria-hidden` art plus real text) |
| Everything editable from `/admin` | Only projects have an API; public site doesn't read it; no auth | Content models for profile, hero, about, experience, education, skills, socials and SEO; server reads on public pages; working admin forms; auth |
| Visitor analytics in admin | None | Choose a source (self-hosted events in Mongo, or a provider with an API), a privacy stance, and an admin view. No fake numbers |

## Risks

- **Security:** Shipping the admin before auth exists exposes write access to the database.
- **Next-auth v5:** It's still beta, so APIs can change between betas. A small credentials-only setup (or a pinned beta) keeps that surface small.
- **Database:** The Atlas cluster in `.env.local` can't be reached. It may have been paused or deleted. Every admin feature depends on fixing this first.
- **Netlify:** The live site is hosted on Netlify. Server routes, Spotify token refresh and analytics writes need Netlify's Next.js runtime. Not checked in this audit.
- **Scope:** The cursor, ASCII art and music-reactive details can slow the page or hurt accessibility. Each needs a reduced-motion, touch and no-JS path.
- **Content:** The redesign depends on real content (bio, project write-ups, screenshots) that doesn't exist yet.

## Open questions for you

1. **Database:** Is the Atlas cluster gone or paused? Should I plan for a new cluster, or for another store?
2. **Admin sign-in:** One admin (you) with email + password, or GitHub OAuth restricted to your account?
3. **Phone number:** Should it stay public on the contact page?
4. **Contact form:** Should it send email (e.g. Resend), store messages for the admin, or both?
5. **Analytics:** Self-hosted (events stored in your DB, no cookies) or a provider (Plausible, Umami, Vercel Analytics)?
6. **Spotify:** Show only "currently playing", or also "last played" when nothing is playing?
7. **Primary goal:** Which matters most for the first release: hiring, freelance or personal brand? It decides the homepage order and the CTAs.
8. **Projects:** Which projects are real and current? Several mock entries point at your GitHub root instead of a repo.
9. **Branding:** Drop "Devfolio" for your name as the brand?

Note: the out-of-date `portfolio-prompt-manager` skill (`.agents/` and `.cursor/`) was deleted at your request before this audit, so there's nothing left to flag.

## Decisions (2026-12-06)

| Topic | Decision |
|---|---|
| Database | New MongoDB Atlas cluster (free M0). You set `MONGODB_URI` locally and in Netlify env vars |
| Hosting | Everything stays on Netlify (pages + API routes as Netlify Functions); DB on Atlas; uploads via Netlify Blobs or Cloudinary |
| Admin login | NextAuth with GitHub, restricted to your GitHub account |
| Contact form | Save to an admin inbox **and** email you (e.g. Resend) |
| Analytics | Self-hosted, cookieless events in MongoDB, charts in `/admin` |
| Phone number | Removed from the public site |
| Main goal | All three (hiring, freelance, brand): one clear positioning line, two CTAs |
| Spotify | Show the last played track (with time) when nothing is playing; offline state if Spotify is unreachable |
| Branding | Keep "Devfolio" as the logo and brand (changed your mind on 2026-12-06); your name stays in the hero and page titles |
| Projects | Open: which of the 10 mock projects are real, linkable, or employer work |

## Proposed phases (draft, for your approval)

1. **Fix what's broken or misleading** (small, can ship to `main` first): real experience, email typo, contact form honesty, API `try` fix, hero visible without JS, remove dead code and unused deps.
2. **Foundation:** DB reconnect, auth for `/admin` + write APIs, content models (profile/site settings, experience, education, skills, projects), public pages read from the DB with the current content migrated.
3. **Admin editing:** working forms for every model, image uploads, SEO fields.
4. **Design direction:** 2–3 directions as static mock pages (one font pair, no blobs, no cards by default) → you pick one → rebuild pages with fewer components.
5. **Signature features:** Spotify now-playing (real or honest empty state), then ASCII art, cursor and music-reactive touches, each with reduced-motion and touch fallbacks.
6. **Analytics:** event capture + admin view, real data only.
