# Design decisions

The redesign is decided section by section. Each entry records what was chosen; the real build follows this file.
Reference sample: `design-samples/blue-green.html` (sample E).

## Direction (2026-12-06)

- Base: sample E, the "man page" terminal layout.
- Brand: `<Devfolio />` stays as the logo.
- Typeface: Martian Mono only (width axis: 87.5 for text, 112.5 for display).
- Colour roles, from the current portfolio palette:
  - Green `#34d399` / `#10b981`: anything you can click or act on.
  - Blue `#05a3ca` / `#4cc4e4`: information (dates, flags' descriptions, status, page header).
  - Base `#0a0a0a`, text `#f5f5f5`, secondary `#d1d1d1`, muted `#9ca3af`.
- Liked across all samples: the proof section (1.88s to 602ms), minimal one-line work descriptions, single-page flow.

## Hero (2026-12-06)

| Element | Decision |
|---|---|
| 3D object | Devfolio `</>` mark, extruded, rendered as coloured ASCII |
| Lighting | Green point light follows the cursor (finger on touch); fixed blue light from the lower left |
| Motion | Slow self-rotation; static frame with reduced motion |
| Background | Drifting blue and green smoke (WebGL noise shader, rendered at 1/4 size), leans slightly toward the cursor |
| Performance | ASCII drawn on a canvas from a pre-drawn glyph atlas (not HTML spans); ~40fps cap; paused when the hero is off screen. Measured 60fps on the dev machine |
| Name | Lowercase, Martian Mono extra-wide, weight 800: `sayantan` / `sinharay` |
| Text next to name | Clickable synopsis: `$ sayantan [--hire] [--freelance] [--say-hi]` |
| `--hire` | Email with subject "Hiring Sayantan" |
| `--freelance` | Email with subject "Freelance project" |
| `--say-hi` | Scrolls to the socials ("see also") |
| Flag hint | Hover or keyboard focus shows what the flag does, in blue, under the synopsis |
| Not chosen | Initials, ASCII portrait, abstract shape; drag to rotate; music pulse in the hero |
| Mouse effects (2026-12-07) | Tilt: the mark leans toward the pointer (eased) on top of its slow spin, back to centre when the pointer leaves. Scatter: characters within ~95px of the pointer are pushed away and spring back. Both fade in and out with the pointer; off with reduced motion. Measured 60fps. Not chosen: decode lens, click ripple |

## Description and proof (2026-12-06)

| Element | Decision |
|---|---|
| NAME section | Dropped; the hero already says who and what |
| DESCRIPTION | Third person, man-page voice: "Works in Pune, India, currently at HashedIn by Deloitte. Cares about..." |
| Results | Three real results from `seed.json`, as a list under the description |
| 1 | `602ms`, with "was 1.88s" struck in blue below: page load at The Digital Group (Webpack rebuild, lazy-loading) |
| 2 | `−30%` UI defects and maintenance at HashedIn (shared component library) |
| 3 | `+40%` delivery speed at HashedIn (library and Storybook) |
| Motion | Each number counts to its final value once when it scrolls into view (1.2s, ease-out). Final values are in the HTML, so no-JS and reduced motion show them directly |
| Colour | Result numbers in green: the one place green marks an outcome rather than an action |
| Not chosen | 90%+ test coverage; static strike; ASCII before/after bars; first-person voice |

## History (2026-12-06)

| Element | Decision |
|---|---|
| Format | `git log` style (no command line above it); a thin graph line joins the jobs |
| Each job | `*` node, date range (blue, `2024-07 – now`), company (bold), role (muted), one-line message with a conventional-commit prefix (`feat:`, `perf:`, `init:`) |
| Detail | One line by default; `[+] details` (green) opens the full list and the tech stack (blue). Native `<details>`: works with keyboard and without JavaScript |
| Content | From `seed.json`: responsibilities, impact and technologies |
| Resume | `get the full version: resume.pdf` (green link) at the end; PDF to be uploaded from `/admin` |
| Education | Separate EDUCATION section after HISTORY, man-page list: UEM Jaipur, 2019–2023, B.Tech CSE, 150+ coding contests organised |
| Not chosen | Man-page list, ASCII tree; one line only; everything always open; education inside HISTORY |

## Examples / projects (2026-12-07)

| Element | Decision |
|---|---|
| Format | `ls -l` style rows under a small `kind  stack  name` header (no command line above it). No year column until real years are known |
| Columns | kind (`side` / `work`, blue), stack (blue), name with trailing `/` (green link), actions |
| Click | Project name goes straight to the live site (new tab). Row actions: `live` (green) and `[+]` details toggle |
| Details | `[+]`/`[-]` opens an inline description and tech stack under the row; panels are open without JavaScript |
| Client work | No links; shows `private` (muted) and details only |
| Hover / focus | Row highlights; a blue hint line says where the click goes ("opens the live site", "shows what it is and how it's built", "client work: details only") |
| Count | 4 featured on the homepage (chosen in `/admin`), then `all projects (N)` linking to an archive page |
| Sample set | weeb-world, react-image-gallery (live), calheers-migration, component-library (private). Real list still to confirm |
| Not chosen | Man-page list, runnable commands; ASCII or screenshot preview on hover; per-project / case-study pages (none exist; the old `/projects/[slug]` route was removed from the code on 2026-12-07) |

### All projects page (2026-12-07)

What `all projects (N)` opens: `/projects`. Sample: `design-samples/projects.html`.

| Element | Decision |
|---|---|
| Header | Man-page line `PROJECTS(1)  <Devfolio />  Devfolio Manual`; `cd ..` (green) goes back to the homepage EXAMPLES |
| Title | `projects` in the extra-wide display weight |
| Filter | `$ ls -l ~/projects [--all] [--work] [--side] [--college]`; one flag active at a time (filled green), `total N` (blue) updates |
| Rows | Exactly the homepage `ls -l` rows: kind, stack, name (live link or plain), `live` / `private` / `no link`, `[+]` details |
| Kinds | `work` (built at a job), `side` (personal), `college` |
| Hover | Same blue hint line as the homepage; hidden on touch |
| Data | All projects from `/admin`, in the order set there; the real page is server-rendered so it works without JavaScript |

## Know more (terminal), footer (2026-12-07)

SEE ALSO and the MESSAGE form were replaced by one simulated terminal (the list felt flat).

| Element | Decision |
|---|---|
| What it is | A terminal simulated in the browser with a fixed command set; no real shell, nothing runs on the server. Visitor input is only ever written as text, never HTML |
| Placement | `KNOW MORE` section near the end of the page (heading renamed from SHELL), bordered panel with a `visitor@devfolio: ~` title bar |
| Commands | `help`, `whoami`, `contact`, `email` (copies the address), `github`, `linkedin`, `resume`, `projects` (alias `ls`), `message`, `clear`; hidden easter egg `sudo hire-me` |
| `message` | Guided prompts: name, email, about (hire / freelance / hello), message, send? (y/n). Each answer is checked with an error that says how to fix it; ctrl+c cancels. Real site: saves to the `/admin` inbox and emails Sayantan |
| Keyboard | Enter runs, Tab completes, ↑ ↓ history, ctrl+l clears, ctrl+c cancels |
| Clickable commands | `[help] [whoami] [contact] [email] [resume] [projects] [message] [clear]` under the prompt; each types itself out, then runs (instant with reduced motion) |
| Minimise | `[_]` in the title bar folds the terminal to just its title bar; `[+]` or a click on the bar restores it. Remembered per visitor (this device only). Clicking a command or `--say-hi` restores it first. Type mode is off while minimised |
| Hero link | `--say-hi` scrolls to the shell and runs `contact` |
| Accessibility | Output is a live log for screen readers; clicking the panel focuses the prompt unless text is being selected; input is 16px so phones don't zoom |
| No-JS / SEO | Plain email, GitHub and LinkedIn links in the HTML, swapped for the terminal by the script |
| Unknown command | `zsh: command not found: <name>. try help` |
| Editable | Command list and answers to come from `/admin` |
| Footer | Man-page last line: `Devfolio 2026   updated <date from the database>   DEVFOLIO(1)` |
| Not chosen | SEE ALSO list + separate form; mailto on click; big sign-off line |

## Now playing / status bar (2026-12-07)

| Element | Decision |
|---|---|
| Placement | Fixed status bar at the bottom of the screen, always visible |
| Mode block | Stays `NORMAL` (vim joke); the state is shown in the track text |
| States | Playing: track + moving equaliser + progress. Paused: track + `paused`, progress frozen. Last played: track + `last played 2h ago`. Offline: `spotify unreachable`, no link |
| Track | `Song — Artist ↗` links to the song on Spotify (new tab) |
| Progress | ASCII bar `[=====---------] 1:23 / 3:40`, ticks every second while playing; hidden on phones |
| Music reaction | Equaliser bars move only while a song is really playing; still otherwise and with reduced motion |
| Data | Real site: `/api/now-playing` (Spotify, cached ~15s). Never fake data; the sample cycles demo states and is labelled as a sample |
| Screen readers | Only the track/state text is announced; the ticking progress is hidden from them |
| Not chosen | Hides on scroll, footer-only; Spotify-state or section-name mode block; ASCII album art; hero smoke reacting to music |

## Glass and page-wide smoke (2026-12-09)

| Element | Decision |
|---|---|
| Smoke | The blue-green smoke is a fixed, full-window background behind the whole page (not only the hero); it keeps drifting (~30fps) after the hero scrolls away and leans toward the pointer anywhere |
| Main panel | DESCRIPTION through KNOW MORE sit on one full-width frosted band (edge to edge): darker `rgba(3, 11, 14, .82)` tint and a faint blue top edge; text stays in the 880px column |
| Band blur | Done in the smoke shader, not with `backdrop-filter`: below the band's top edge the smoke is drawn with only its 2 broadest noise layers, so it looks blurred. The band's position is passed to the shader each frame |
| Real blur | Only the thin pinned header and the status bar: `rgba(6, 26, 32, .55)`, `blur(14px) saturate(140%)`, light top edge |
| Why not real blur on the band | Measured: `backdrop-filter: blur(22px)` on the full-width band over moving smoke gave 17 slow frames in 200 (p95 33ms); an earlier panel version gave p95 50ms. Shader-side softening: steady 60fps |
| Terminal | Solid background `#050c10` (no glass), so the terminal reads as its own window |
| Fallback | Browsers without `backdrop-filter` get a near-solid header and status bar |

## Phone layout (2026-12-07)

Checked every section at 390px and 360px wide; no sideways scrolling at either.

| Element | Phone behaviour |
|---|---|
| Hero | ASCII mark lifted above the name and scaled to 62%, so they never overlap; manhead hides "User Commands" |
| Synopsis | Each `[--flag]` stays on one line (wraps as a whole) |
| Results | Number above its caption |
| History | Date and `[+] details` on the first line, company and message below; details full width |
| Projects | Name and actions on the first line, kind and stack below; the hover hint is hidden on touch screens |
| Know more | Terminal output 300px tall, 13px text; input stays 16px so phones don't zoom; command buttons wrap |
| Status bar | Track takes the free space with an ellipsis; progress bar and location hidden |

## Cursor (2026-12-07)

Mouse and trackpad only; touch screens keep the normal behaviour.

| Area | Cursor |
|---|---|
| Default | Blue block, one character cell, snaps to the character grid (difference blend) |
| Links and buttons | Green verb label: `open`, `compose` (email links), `details` (toggles), `run` (terminal commands) |
| Hero stage | Same snapping block (the green light on the mark still follows the pointer) |
| Text (paragraphs, list items, captions) | Thin blue I-beam so selecting and copying feels normal |
| Terminal (KNOW MORE) | Page cursor hides. Pointing at the terminal puts focus in the prompt (type mode, never while selecting text). The prompt's own cursor is the same block: solid while typing, blinking when idle, hollow outline when not focused; follows arrow keys |
| Trail | None |
| Reduced motion | Terminal caret doesn't blink |
| Not chosen | Smooth block, blinking underscore, system cursor; bracketing links; growing block; ASCII trail; green glow over the hero (tried, removed) |

## Status

All sections decided. Next: build the real site from this file (sample: `design-samples/blue-green.html`).
