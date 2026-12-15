'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Scroll-in reveal, once per page load, like a terminal printing a section:
 *
 * 1. the heading types out with a block caret, like a command being entered,
 * 2. a short pause,
 * 3. the details type out fast, one after another, like the command's output.
 *
 * Typing uncovers text that is already in the page (a clip-path that grows line by line,
 * one character cell at a time), so nothing shifts and screen readers and search engines
 * read it as usual. The terminal box fades and rises instead.
 *
 * Content is rendered visible on the server, so no-JS readers see everything. With JS, only
 * items still below the fold are hidden, so nothing on screen flickers. When an item is
 * done its marks are removed, so its own styles come back. Headings never move: they are
 * scroll-snap targets. Reduced motion skips it all. Touch works the same as mouse.
 */

const CARET = ['.band > h2', '.band .page-title', '.band .cmd', '.band .ls-all', '.band .resume'].join(', ');

const TYPED = [
  CARET,
  '.band .ind > p',
  '.band .results .metric',
  '.band .results .what',
  '.band .commit',
  '.band dl.ind > div',
  '.band .total',
  '.band .ls-head',
  '.band .proj',
  '.band .ls-hint',
  '.signoff > *',
].join(', ');

const HEAD = `${CARET}, .signoff .big`;
const FADED = '.band .ind:has(> .shell, > .shell-static)';

const HEAD_CHAR = 55; // ms per character of a heading or command
const HEAD_MAX = 800;
const PAUSE = 350; // after a heading, before its details
const GAP = 250; // after a section's details, before the next heading
const BODY_CHAR = 7; // ms per character of output
const BODY_MIN = 250;
const BODY_MAX = 1200;
const NEXT = 170; // ms between the starts of consecutive details
const MAX_LAG = 2500; // the longest backlog kept when scrolling fast
const RISE = 700;
const BLINK = 900;

type Line = { top: number; bottom: number; left: number; right: number };

/** The element's text as visual rows, in its own coordinates. */
function rows(el: HTMLElement): Line[] {
  const range = document.createRange();
  range.selectNodeContents(el);
  const box = el.getBoundingClientRect();
  const rects = [...range.getClientRects()].filter((r) => r.width > 0.5 && r.height > 0.5).sort((a, b) => a.top - b.top);
  const out: Line[] = [];
  for (const r of rects) {
    const line = out.find((l) => r.top < l.bottom - 2 && r.bottom > l.top + 2);
    const rel = { top: r.top - box.top, bottom: r.bottom - box.top, left: r.left - box.left, right: r.right - box.left };
    if (line) {
      line.top = Math.min(line.top, rel.top);
      line.bottom = Math.max(line.bottom, rel.bottom);
      line.left = Math.min(line.left, rel.left);
      line.right = Math.max(line.right, rel.right);
    } else out.push(rel);
  }
  return out.sort((a, b) => a.top - b.top);
}

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    const timers = new Set<number>();
    const frames = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        fn();
      }, Math.max(0, ms));
      timers.add(t);
    };
    const done = (el: HTMLElement) => {
      el.removeAttribute('data-rv');
      el.removeAttribute('data-caret');
      el.style.removeProperty('clip-path');
      for (const p of ['--rv-d', '--cx', '--cy', '--cw', '--chh']) el.style.removeProperty(p);
    };

    /** How many character cells the element's text spans, and how wide one is. */
    const cells = (el: HTMLElement) => {
      const lines = rows(el);
      const cw = parseFloat(getComputedStyle(el).fontSize) * 0.6 || 8;
      const total = lines.reduce((s, l) => s + (l.right - l.left), 0);
      return { lines, cw, chars: Math.max(1, Math.round(total / cw)) };
    };

    /** Uncover the element's text row by row, one character cell at a time, over `dur` ms. */
    const type = (el: HTMLElement, caret: boolean, dur: number) => {
      const { lines, cw, chars } = cells(el);
      el.removeAttribute('data-rv');
      if (lines.length === 0) return done(el);
      const w = el.offsetWidth;
      const pad = 4;
      if (caret) {
        el.setAttribute('data-caret', 'on');
        el.style.setProperty('--cw', `${cw}px`);
      }

      const draw = (k: number) => {
        // k = characters uncovered so far; find the row it ends on
        let left = k * cw;
        let i = 0;
        while (i < lines.length - 1 && left > lines[i].right - lines[i].left) {
          left -= lines[i].right - lines[i].left;
          i++;
        }
        const l = lines[i];
        const x = l.left + Math.min(left, l.right - l.left) + (caret ? cw : 0);
        el.style.clipPath = `polygon(${-pad}px ${-pad}px, ${w + pad}px ${-pad}px, ${w + pad}px ${l.top}px, ${x}px ${l.top}px, ${x}px ${l.bottom}px, ${-pad}px ${l.bottom}px)`;
        if (caret) {
          el.style.setProperty('--cx', `${x - cw}px`);
          el.style.setProperty('--cy', `${l.top}px`);
          el.style.setProperty('--chh', `${l.bottom - l.top}px`);
        }
      };

      const t0 = performance.now();
      draw(0);
      const tick = (now: number) => {
        const k = Math.min(chars, Math.floor(((now - t0) / dur) * chars));
        draw(k);
        if (k < chars) {
          const f = requestAnimationFrame(tick);
          frames.add(f);
          return;
        }
        el.style.removeProperty('clip-path');
        if (caret) {
          el.setAttribute('data-caret', 'blink');
          later(BLINK * 2, () => done(el));
        } else done(el);
      };
      frames.add(requestAnimationFrame(tick));
    };

    // One queue for the page: a heading types once everything before it has finished, then
    // after a pause its details start one after another, each typing fast.
    let free = 0; // when the next detail may start
    let busy = 0; // when everything queued so far has finished typing
    const io = new IntersectionObserver(
      (entries) => {
        const arriving = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        const now = performance.now();
        // a long backlog from a fast scroll is pulled in; within a batch the order always holds
        busy = Math.min(busy, now + MAX_LAG);
        free = Math.min(free, busy);
        const cap = (t: number) => Math.max(now, t);
        for (const el of arriving) {
          io.unobserve(el);
          if (el.matches(FADED)) {
            const start = cap(free);
            el.style.setProperty('--rv-d', `${start - now}ms`);
            el.setAttribute('data-rv', 'in');
            later(start - now + RISE + 80, () => done(el));
            free = start + NEXT;
            busy = Math.max(busy, start + RISE);
          } else if (el.matches(HEAD)) {
            const start = cap(busy + GAP);
            const dur = Math.min(HEAD_MAX, cells(el).chars * HEAD_CHAR);
            later(start - now, () => type(el, el.matches(CARET), dur));
            free = start + dur + PAUSE;
            busy = free;
          } else {
            const start = cap(free);
            const dur = Math.min(BODY_MAX, Math.max(BODY_MIN, cells(el).chars * BODY_CHAR));
            later(start - now, () => type(el, false, dur));
            free = start + NEXT;
            busy = Math.max(busy, start + dur);
          }
        }
      },
      { rootMargin: '0px 0px -10% 0px', threshold: 0 },
    );

    const items = [...document.querySelectorAll<HTMLElement>(`${TYPED}, ${FADED}`)].filter(
      (el) => el.getBoundingClientRect().top > innerHeight * 0.9,
    );
    for (const el of items) {
      el.setAttribute('data-rv', el.matches(FADED) ? 'wait' : 'hide');
      io.observe(el);
    }

    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
      frames.forEach(cancelAnimationFrame);
      items.forEach(done);
    };
  }, [pathname]);

  return null;
}
