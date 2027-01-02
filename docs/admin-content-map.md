# Admin content map

Every piece of content on the redesigned site, and the `/admin` screen and field that controls it.
Nothing on the public site is hard-coded except the layout. Reference: `design-samples/blue-green.html` (site) and `design-samples/admin.html` (admin, in the current admin's style: sidebar, cards, Inter).

## Screens

| Admin screen | Controls on the site | Stored as |
|---|---|---|
| Dashboard | Nothing public; analytics, unread messages, Spotify status | reads other collections |
| Profile | Hero, page header, footer, status-bar location, SEO | `settings` (one document) |
| About | DESCRIPTION text and the results list | `settings.description`, `results[]` |
| Experience | HISTORY rows and their `[+] details` | `experience[]` |
| Education | EDUCATION section | `education[]` |
| Projects | Homepage EXAMPLES (featured 4) and the all-projects page | `projects[]` |
| Terminal | KNOW MORE commands and their output | `commands[]` |
| Messages | Messages sent with the terminal's `message` command | `messages[]` |
| Now playing | Status bar (Spotify connection and visibility) | `settings.spotify` + live API |
| Settings | Analytics on/off, admin access, resume file | `settings` |

## Field by field

### Profile → hero, header, footer

| On the site | Field | Notes |
|---|---|---|
| `sayantan` / `sinharay` (hero name) | Name | Shown lowercase on two lines; stored as typed |
| `frontend engineer, Pune. open to roles…` (line under the synopsis) | Hero line | One line, ~70 characters |
| `--hire` email subject | Hire subject | Default "Hiring Sayantan" |
| `--freelance` email subject | Freelance subject | Default "Freelance project" |
| Email used by `--hire`, `--freelance`, terminal `email`/`contact` | Email | One address for the whole site |
| GitHub and LinkedIn links | Social links | List: label + URL; order kept |
| `Pune 18.5°N` in the status bar | Location label | Free text |
| `<Devfolio />`, `DEVFOLIO(1)` | Brand | Fixed text unless changed here |
| Page title and description in search results | SEO title, SEO description | Description max ~160 characters |
| `updated 2026-12-07` in the footer | (automatic) | Date of the last saved change in admin |

### About → DESCRIPTION and results

| On the site | Field | Notes |
|---|---|---|
| The DESCRIPTION paragraph | Description | Plain text, one or two short paragraphs; line breaks kept |
| Each result row (`602ms`, `−30%`, `+40%`) | Results list | Add, remove, reorder, hide. Each row: value, optional "was" value, caption, count style |
| `602ms` / `was 1.88s` | Value `602ms`, Was `1.88s` | "Was" appears struck through under the value |
| Count-up animation | Count from / to | Optional numbers the animation counts between; without them the value just appears |

**To change the description:** About → Description → edit the text → Save changes. **To change a highlight number:** About → Results → edit the row (or Add result) → Save changes. The site updates on the next page load.

### Experience → HISTORY

| On the site | Field | Notes |
|---|---|---|
| `2024-07 – now` | Start (month), End (month) or "current" | |
| Company (bold), role (muted) | Company, Role | |
| `feat: React 15 to 18 migration…` | Prefix (`feat` / `perf` / `fix` / `init` / `refactor`), Message | The one-line summary |
| Bullets in `[+] details` | Highlights | List: add, remove, reorder |
| Blue tech line in details | Tech stack | Comma-separated |
| Order on the page | Drag/arrow order | Newest first by default |

**To change a job's highlight points:** Experience → Edit on the job → Highlights → edit, add, reorder or delete bullets → Save.

### Education → EDUCATION

Institution, years, degree and field, one note line (e.g. "Organised 150+ student coding contests").

### Projects → EXAMPLES and the all-projects page

| On the site | Field | Notes |
|---|---|---|
| `kind` column | Kind | `work`, `side`, `college` |
| Small text above the name | Status | None (default, shows nothing), `starting`, `in progress` or `done`. Projects page only |
| Line under the list while hovering | One-line summary | Up to 100 characters. Empty = says where a click goes |
| `stack` column | Short stack | Up to three skills for the row, picked from the shared search |
| Name `expense-master/` | Name | Lowercase, hyphenated; trailing `/` added by the site |
| Name link and `live` | Live URL | Empty = no link |
| `code` | Code URL | Optional |
| `private` / `no link` | Private | Hides links even if URLs exist (client work) |
| `[+] details` text | Description | Two or three sentences |
| Blue tech line in details | Full tech stack | Skills picked from the shared search |
| Shown on the homepage | Featured | Exactly 4; the admin warns at 5 |
| Order | Order | Same order on both pages |
| `all projects (N)` | (automatic) | Count of visible projects |

### Terminal → KNOW MORE

| On the site | Field | Notes |
|---|---|---|
| A command (`whoami`, `contact`…) | Name | Lowercase, one word |
| Its line in `help` | Help text | Short |
| What it prints | Output | Lines of text; `[label](url)` becomes a link |
| Shown in `help` | Hidden | Easter eggs like `sudo hire-me` |
| Clickable command row | Show as button | Which commands get a `[button]` |
| Built-ins | Locked | `help`, `clear`, `email` (copies), `message` (writes to the inbox), `projects` (reads Projects) |

### Messages → messages from `message`

Each message: name, email, about (hire / freelance / hello), text, time. Actions: mark read/unread, reply (opens email), archive, delete. You also get an email for each new message.

### Now playing → status bar

Connect or disconnect Spotify, show or hide the bar, and see the last time it fetched a track. There's no track text to edit: the bar shows only real Spotify data, or `spotify unreachable`.

### Settings

Resume PDF upload (used by `resume.pdf` in HISTORY and the terminal `resume` command), analytics on/off, and the GitHub account allowed to sign in.

## Not editable (by design)

Layout, colours, fonts, the cursor, the 3D mark and smoke, and section names (DESCRIPTION, HISTORY, EXAMPLES, KNOW MORE). These live in code so the site stays consistent.
