'use client';

import { useEffect, useRef, useState } from 'react';

/**
 * Terminal typing, reusable anywhere on the public site: `<Typed text="…" />`.
 *
 * The full text is rendered on the server, so no-JS readers, screen readers and search
 * engines always get all of it. With JS and full motion, text that starts below the fold
 * is typed in once, the first time it scrolls into view: real characters appear one by one
 * with a block caret riding the line. The part not yet typed stays in the page as invisible
 * text, so lines wrap exactly as they will at the end and nothing on the page moves.
 *
 * `kind="cmd"` is a command (headings, short prompt lines): typed at a human pace, with small
 * hesitations; its caret rests at the end until the output starts. `kind="out"` is the command's
 * output: typed fast. One queue for the page makes a section read like a terminal session:
 * a command, a short pause, then its output lines one after another, then the next command.
 */

type Kind = 'cmd' | 'out';
/** `fade`: a block that shows when its command's output begins (Reveal.tsx). */
type Job = { kind: Kind | 'fade'; chars: number; run: (delay: number, dur: number) => void };

/**
 * One fixed rate per character, the same in every section: a line's duration is its length
 * times the rate, with no floor or cap. (A cap made long lines, such as a degree with a note,
 * type several times faster than short ones; overlapping lines and a backlog speed-up made
 * whole sections like Education look faster still.) Lines type one after another.
 */
const CMD_MS = 32; // per character of a command
const OUT_MS = 4; // per character of output
const PAUSE = 140; // between a command and its output
const GAP = 90; // between the last output line and the next command
/** Below this share of the screen height counts as below the fold: those parts wait for their turn. The observer looks a little further (below, and everything above), so the whole page prepares ahead of the scroll. */
export const BELOW = 0.88;
/**
 * Row by row, not whole sections: a section such as History is taller than the screen, so
 * fading it in as one block showed the dates, `[+] details` and `feat:` labels of rows far
 * below the fold long before their own text had typed. Each row now waits for its own turn.
 */
export const RISE = [
  '.band .ind > p', // the description, `get the full version`, `all projects`
  '.band .results > li > *', // each li is display: contents (one grid row), so its number and caption go in on their own
  '.band details.commit',
  '.band dl.ind > div',
  '.band .ls-head',
  '.band .proj',
  '.band .ind > .shell',
  '.band .ind > .shell-static',
  '.band.plain .cmd',
  '.band.plain .total',
].join(', ');

const jobs = new Map<Element, Job>();
/** Pages already shown since the last full load: coming back to one by a link shows it as it is, without replaying. */
const seen = new Set<string>();
let showing: string | null = null; // the page whose first showing is playing now
/** True when this page was already shown by an earlier visit, so nothing on it should replay. */
export const seenBefore = () => seen.has(location.pathname) && showing !== location.pathname;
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
let io: IntersectionObserver | null = null;
let free = 0; // when the next output line may start
let busy = 0; // when everything queued so far is typed
/** The queue never runs more than this far ahead: after a jump down the page, content plays together instead of waiting its turn. */
const MAX_WAIT = 500;

/**
 * Phones scroll in quick flicks, so a whole screen can arrive at once: there everything types at
 * twice the speed (the whole page, so it is still one steady speed on a phone).
 */
const touch = () => matchMedia('(pointer: coarse)').matches;

function schedule(entries: IntersectionObserverEntry[]) {
  const now = performance.now();
  // a jump (or a slow start) leaves a backlog: drop it so what is on screen is never held up by what is not
  if (free > now + MAX_WAIT) free = now + MAX_WAIT;
  if (busy > now + MAX_WAIT) busy = now + MAX_WAIT;
  const pace = touch() ? 0.5 : 1;
  entries
    .filter((e) => e.isIntersecting && jobs.has(e.target))
    .map((e) => e.target)
    .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
    .forEach((el) => {
      const job = jobs.get(el)!;
      jobs.delete(el);
      io?.unobserve(el);
      if (job.kind === 'fade') {
        const start = Math.max(now, free);
        job.run(start - now, 0);
        free = start;
      } else if (job.kind === 'cmd') {
        const start = Math.max(now, busy + GAP * pace);
        const dur = job.chars * CMD_MS * pace;
        job.run(start - now, dur);
        free = start + dur + PAUSE * pace;
        busy = free;
      } else {
        const start = Math.max(now, free);
        const dur = job.chars * OUT_MS * pace;
        job.run(start - now, dur);
        free = start + dur;
        busy = Math.max(busy, start + dur);
      }
    });
}

/** Join the page's typing queue: `job.run` is called once, in page order, when it is this element's turn. */
export function enqueue(el: Element, job: Job) {
  io ??= new IntersectionObserver(schedule, { rootMargin: `10000px 0px 60% 0px` });
  jobs.set(el, job);
  io.observe(el);
  return () => {
    jobs.delete(el);
    io?.unobserve(el);
  };
}

/** Cumulative time (0..1) at which each character lands: small random hesitations, longer after spaces and punctuation. */
function rhythm(text: string, kind: Kind) {
  let seed = text.length * 9301 + 49297;
  const rand = () => ((seed = (seed * 9301 + 49297) % 233280) / 233280);
  const steps = [...text].map((ch) => {
    let w = kind === 'cmd' ? 0.55 + rand() * 0.9 : 0.8 + rand() * 0.4;
    if (ch === ' ') w *= kind === 'cmd' ? 1.6 : 1.2;
    if (/[.,:;—–-]/.test(ch)) w *= kind === 'cmd' ? 2.2 : 1.5;
    return w;
  });
  const total = steps.reduce((a, b) => a + b, 0);
  let acc = 0;
  return steps.map((w) => (acc += w) / total);
}

export function Typed({ text, kind = 'out', caret: withCaret = true, className }: { text: string; kind?: Kind; caret?: boolean; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);
  const [shown, setShown] = useState<number | null>(null); // null: all of it, as rendered on the server
  const [caret, setCaret] = useState<'off' | 'on'>('off');

  useEffect(() => {
    const el = ref.current;
    if (!el || !text) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    if (seenBefore()) return;
    // already on screen: leave it. Judged by its row, so a row is either left as it is or plays whole
    if ((el.closest(RISE) ?? el).getBoundingClientRect().top <= innerHeight * BELOW) return;

    let timer = 0;
    let frame = 0;
    const marks = rhythm(text, kind);
    setShown(0);
    const stop = enqueue(el, {
      kind,
      chars: text.length,
      run: (delay, dur) => {
        timer = window.setTimeout(() => {
          setCaret('on');
          const t0 = performance.now();
          const tick = (now: number) => {
            const p = (now - t0) / dur;
            let k = 0;
            while (k < marks.length && marks[k] <= p) k++;
            setShown(k);
            if (k < marks.length) {
              frame = requestAnimationFrame(tick);
              return;
            }
            setShown(null);
            // a command's caret rests at the end of the line until its output starts
            if (kind === 'cmd') timer = window.setTimeout(() => setCaret('off'), PAUSE);
            else setCaret('off');
          };
          frame = requestAnimationFrame(tick);
        }, delay);
      },
    });

    return () => {
      stop();
      clearTimeout(timer);
      cancelAnimationFrame(frame);
      setShown(null);
      setCaret('off');
    };
  }, [text, kind]);

  const cur = caret === 'off' || !withCaret ? null : <span className="ty-caret" aria-hidden="true" />;
  return (
    // data-ty="wait": queued, not started; CSS hides the labels that belong to this text (`feat:`, years) until it starts
    <span ref={ref} className={className} data-ty={shown === 0 && caret === 'off' ? 'wait' : undefined}>
      {shown === null ? (
        <>
          {text}
          {cur}
        </>
      ) : (
        <>
          {text.slice(0, shown)}
          {cur}
          <span className="ty-rest">{text.slice(shown)}</span>
        </>
      )}
    </span>
  );
}
