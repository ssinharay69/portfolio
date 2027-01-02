# Portfolio — Sayantan Sinharay

Personal portfolio of a frontend engineer. Live: https://sayantan-devfolio.netlify.app/
Purpose: get hired, build a personal brand, attract freelance work.

## Goals and decisions
- Redesign: fewer, simpler components; no card overload; minimal but never boring;
  experimental and personal, not a generic developer portfolio.
- Avoid the current generic patterns: blurred gradient blobs, gradient hero text,
  pill badges everywhere, four font families, uniform section rhythm, cliché copy.
- Signature features: live Spotify now-playing, a context-aware cursor, subtle
  music-reactive details, ASCII art for a coding vibe.
- Spotify is a personal touch, not the theme. Do not design around music or artists.
- Everything on the public site must be editable from `/admin` without code changes.
- Visitor analytics shown in the admin.
- Claude Code is the only dev tool; no Cursor files or branches.
- Audit findings and phased plan: `docs/audit-report.md`.

## Working rules
- No file changes without the user's approval of the plan or step.
- Never claim something was run or tested unless it actually was; report real output.
- Honest fallbacks only: no fake data for Spotify, analytics, or stats.
  Show an empty or offline state instead.
- Never print secret values from `.env*` files; `.env.local` is not committed.
- Every motion feature needs a reduced-motion, touch and no-JS path.
- Branch from `main` for each change; commit only when asked.

## Stack
- Next.js 16 (App Router, Turbopack), React 19, TypeScript
- Tailwind CSS 4 (`src/styles/globals.css`), shadcn-style UI in `src/components/ui`
- framer-motion
- MongoDB + Mongoose (`src/lib/mongodb.ts`, `src/lib/models`); skipped when `MONGODB_URI` unset
- Auth.js (NextAuth v5 beta): GitHub sign-in, allowlist `ADMIN_GITHUB_LOGINS`; `src/proxy.ts` + panel layout guard `/admin`
- Hosting: Netlify

## Layout
- `src/app/(site)` public pages; `src/app/admin` admin; `src/app/api` routes
- Public pages read MongoDB via `src/lib/data` (cached, tag `content`); admin editors use `src/lib/admin` (zod schemas, uncached loads, Server Actions that call `updateTag('content')`)

## Commands
Use Node 24 (`nvm use 24`); some shells default to Node 15 / npm 7, which rewrites the lockfile to v2.
```bash
npm run dev        # dev server on :4747 (fixed; OAuth and Spotify redirect URIs use it)
npm run lint
npm run typecheck
npm run build
```
