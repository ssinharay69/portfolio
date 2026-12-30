/**
 * Scroll-in motion for the public site: when each part of the page plays, and at what pace.
 *
 * The page is a list of units (a heading, a paragraph, a job, a project row...). A unit plays
 * once per full page load, when its own top edge enters the screen. There is no queue: nothing
 * waits for the parts above it, so a jump to the bottom plays the bottom straight away. A heading
 * brings the first line of its section with it. Units that enter in the same moment are a few
 * hundredths of a second apart, so a full screen arriving at once still reads top to bottom.
 *
 * The only sequence is History: a line drops from one job to the next, then that job opens.
 *
 * Typed (text), CountUp (numbers) and Reveal (the rows themselves) all join through `onEnter`.
 */

/** Rows that slide in as well as having their text written. Row by row, because a section can be taller than the screen. */
export const ROWS = [
  '.band .ind > p', // the description, `get the full version`, `all projects`
  '.band .results > li > *', // each li is display: contents (one grid row)
  '.band details.commit',
  '.band dl.ind > div',
  '.band .ls-head',
  '.band .proj',
  '.band .ind > .shell',
  '.band .ind > .shell-static',
  '.band.plain .cmd',
  '.band.plain .total',
].join(', ');
/** Only fades: the sign-off is a scroll-snap target, so it must not move. It plays in SignOffTyped.tsx, not here. */
export const FADES = '.signoff > *';
const UNITS = `.band h2, ${ROWS}, ${FADES}`;

/** One pace for all text, headings included: how long after one character the next one starts. */
export const CHAR_MS = 7;
/** How long a character takes to go from blur to sharp. Matches `ty-ink` in site.css. */
export const INK_MS = 380;
/**
 * Things that open slide like a drawer (the terminal, job and project details): a soft start and a
 * soft landing, longer for a taller drawer. The page's own easing is too quick off the mark here:
 * it covers most of the height in the first moments, so a tall drawer seems to appear at once.
 */
export const drawerTiming = (px: number) => ({ duration: Math.min(450 + px, 1000), easing: 'cubic-bezier(.6, 0, .2, 1)' });
/** Between lines of one unit, and between units that enter together. */
const STEP_MS = 50;
const MAX_STAGGER = 300;
/** History: how long the line takes to drop (`cm-line` in site.css), and the least time between two jobs opening. */
const LINE_MS = 240;
const JOB_MS = 320;
/** Longest a job may wait for the ones above it. */
const JOB_CAP = 1000;

/** The share of the screen height at which a unit counts as on screen: just clear of the status bar. */
const EDGE = 0.93;
/** In px. Not from innerHeight, nor the observer's own bounds: phones report both too tall while the page settles into its width. */
const edge = () => document.documentElement.clientHeight * EDGE;

type Run = (delay: number) => void;
const waiting = new Map<Element, Set<Run>>();
const starts = new WeakMap<Element, number>(); // when each job opens
let io: IntersectionObserver | null = null;

/** Pages already shown since the last full load: coming back to one by a link shows it as it is, without replaying. */
const seen = new Set<string>();
let showing: string | null = null; // the page whose first showing is playing now
const seenBefore = () => seen.has(location.pathname) && showing !== location.pathname;
/** Called once per navigation (Reveal, in the layout); returns whether this page should animate. */
export function arrive(path: string) {
  if (!seen.has(path)) {
    seen.add(path);
    showing = path;
    return true;
  }
  if (showing !== path) showing = null;
  return showing === path;
}

const unitOf = (el: Element) => el.closest(UNITS) ?? el;

/** Whether this element should animate: full motion, first showing, and its unit still below the screen. */
export function willPlay(el: Element) {
  if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return false;
  return !seenBefore() && unitOf(el).getBoundingClientRect().top > edge();
}

/** Drop the line from this job to the next one (site.css), after `delay` ms. */
function dropLine(job: Element, delay: number) {
  if (!job.hasAttribute('data-line')) return;
  setTimeout(() => job.setAttribute('data-line', 'drop'), Math.max(0, delay));
  setTimeout(() => job.removeAttribute('data-line'), Math.max(0, delay) + LINE_MS + 700);
}

/** A job opens once the line from the job above has reached it. Returns its delay. */
function jobDelay(job: Element, now: number, delay: number) {
  const prev = job.previousElementSibling;
  const next = job.nextElementSibling;
  const before = prev?.matches('.commit[data-line]') ? starts.get(prev) : undefined;
  if (before !== undefined) {
    delay = Math.min(Math.max(delay + LINE_MS, before + JOB_MS - now), JOB_CAP);
    dropLine(prev!, delay - LINE_MS);
  }
  starts.set(job, now + delay);
  // scrolling up, the job below is already open: this one's line drops after it
  if (next && starts.has(next)) dropLine(job, delay + JOB_MS - LINE_MS);
  return delay;
}

function play(unit: Element, now: number, delay: number) {
  const runs = waiting.get(unit);
  if (!runs) return;
  waiting.delete(unit);
  io?.unobserve(unit);
  const start = unit.matches('.commit') ? jobDelay(unit, now, delay) : delay;
  let line = 0;
  runs.forEach((run) => run(start + STEP_MS * line++));
}

function entered(entries: IntersectionObserverEntry[]) {
  const now = performance.now();
  entries
    .filter((e) => {
      if (!e.isIntersecting || !waiting.has(e.target)) return false;
      if (e.target.getBoundingClientRect().top <= edge() + 1) return true;
      // a false alarm (see edge): look again once things have settled
      io?.unobserve(e.target);
      setTimeout(() => waiting.has(e.target) && io?.observe(e.target), 200);
      return false;
    })
    .sort((a, b) => a.boundingClientRect.top - b.boundingClientRect.top)
    .forEach(({ target }, i) => {
      const delay = Math.min(i * STEP_MS, MAX_STAGGER);
      play(target, now, delay);
      if (!target.matches('h2')) return;
      const body = target.nextElementSibling;
      const first = body && [...body.querySelectorAll(ROWS)].find((el) => el.getClientRects().length > 0);
      if (first) play(first, now, delay + STEP_MS);
    });
}

/** Call `run(delay)` once, when the unit this element belongs to enters the screen. Returns a cancel. */
export function onEnter(el: Element, run: Run) {
  const unit = unitOf(el);
  io ??= new IntersectionObserver(entered, { rootMargin: `0px 0px -${Math.round((1 - EDGE) * 100)}% 0px` });
  const runs = waiting.get(unit) ?? new Set<Run>();
  runs.add(run);
  waiting.set(unit, runs);
  io.observe(unit);
  return () => {
    runs.delete(run);
    if (runs.size > 0 || waiting.get(unit) !== runs) return;
    waiting.delete(unit);
    io?.unobserve(unit);
  };
}
