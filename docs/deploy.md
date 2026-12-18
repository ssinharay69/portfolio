# Deploying Devfolio to Netlify

The steps only you can do, in order. Never paste secret values into chat or commit them.

## 1. Production database (MongoDB Atlas)

1. In Atlas → **Network Access**, allow `0.0.0.0/0`. Netlify functions have no fixed IP address,
   so the database is protected by its password instead.
2. Copy your local content to Atlas, so production starts with exactly what you edited in the local admin.
   This needs the MongoDB Database Tools (`mongodump` / `mongorestore`):

   ```bash
   mongodump --uri="mongodb://127.0.0.1:27017/devfolio_dev" --out=/tmp/devfolio-dump
   mongorestore --uri="<your Atlas connection string>" --nsFrom='devfolio_dev.*' --nsTo='devfolio.*' /tmp/devfolio-dump
   ```

   Before copying, check the local job titles. One of the HashedIn titles changed to "Test Engineer II" on 11 Dec.
   Alternatively, run `npm run seed -- --prod` to start from the seed data in `.env.local`'s database.

## 2. GitHub sign-in for the live admin

GitHub allows one callback URL per OAuth app, so make a **second** OAuth app for production
(github.com/settings/developers → New OAuth App):

- Homepage URL: `https://sayantan-devfolio.netlify.app`
- Callback URL: `https://sayantan-devfolio.netlify.app/api/auth/callback/github`

### Admin on deploy previews

Deploy preview URLs change with every PR and GitHub OAuth callbacks can't use wildcards, so
previews borrow staging's callback through Auth.js's redirect proxy. In Netlify, set
`AUTH_REDIRECT_PROXY_URL=https://staging--sayantan-devfolio.netlify.app/api/auth` for the
**Deploy Previews** and **Branch deploys** contexts, and leave it unset in Production. On a preview,
Sign in goes to GitHub, comes back to staging, and staging sends you on to the preview.
It only works if previews and staging use the **same `AUTH_SECRET`**, because the proxy has to
decrypt the preview's sign-in state.

## 3. Spotify

In your Spotify app's settings (developer.spotify.com/dashboard), **add** this redirect URI.
Keep the local one too:

`https://sayantan-devfolio.netlify.app/api/spotify/callback`

## 4. Netlify environment variables

Site configuration → Environment variables. Mark the secret ones as **secret**.

| Name | Value |
|---|---|
| `MONGODB_URI` | Atlas connection string (`mongodb+srv://…/devfolio`) |
| `AUTH_SECRET` | a new long random string (`openssl rand -base64 32`). Don't reuse the local one |
| `AUTH_TRUST_HOST` | `true` (Auth.js needs it outside Vercel) |
| `AUTH_GITHUB_ID` / `AUTH_GITHUB_SECRET` | from the production OAuth app in step 2 |
| `ADMIN_GITHUB_LOGINS` | your GitHub username |
| `RESEND_API_KEY` | from resend.com (optional: without it, messages are still saved) |
| `MESSAGES_TO` | where message alerts go (optional) |
| `SPOTIFY_CLIENT_ID` / `SPOTIFY_CLIENT_SECRET` | from the Spotify app (optional) |
| `SITE_URL` | only if you add a custom domain later, e.g. `https://sayantan.dev` |

Remove the old site's variables if they're still there: `NEXTAUTH_URL`, `NEXTAUTH_SECRET`, `NEXT_PUBLIC_BASE_URL`.

Node 24 is picked up from `.nvmrc`.

## 5. Deploy, then finish in the live admin

1. Merge the phase branches into `main` and push; Netlify builds `main`.
2. Open `https://sayantan-devfolio.netlify.app/admin` and sign in with GitHub.
3. **Settings** → upload the resume again (files live in the database you deploy to).
4. **Now playing** → connect Spotify again. The saved token is encrypted with `AUTH_SECRET`, which is new in production.
5. Check on your phone: the homepage, the terminal's `message` command, and the 404 page (`/anything`).
6. Paste the homepage link into LinkedIn's Post Inspector (linkedin.com/post-inspector) to see the preview card.

## Checks you can run any time

```bash
npm run lint && npm run typecheck && npm test
npm run build && npm start   # serves on :4747
npm run test:e2e
```
