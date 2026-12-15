'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Scroll-in reveal, once per page load.
 *
 * - Headings and short command lines type out like a command being entered, with a block
 *   caret that blinks twice and goes. The text is in the page the whole time: it is only
 *   uncovered one character cell at a time (the site is monospace), so nothing shifts and
 *   screen readers and search engines read it as usual.
 * - Everything else fades and rises a little, and items that arrive together (projects,
 *   jobs, results) come in one after another, after the heading above them has typed.
 *
 * Content is rendered visible on the server, so no-JS readers see everything. With JS, only
 * items still below the fold are hidden, so nothing on screen flickers. When an item is
 * done its marks are removed, so its own styles come back. Headings never move: they are
 * scroll-snap targets. Reduced motion skips it all. Touch works the same as mouse.
 */

const TYPED = ['.band > h2', '.band .page-title', '.band .cmd', '.band .ls-all', '.band .resume', '.signoff .big'].join(', ');

const ITEMS = [
  TYPED,
  '.band .ind > p',
  '.band .results .metric',
  '.band .results .what',
  '.band .commit',
  '.band dl.ind > div',
  '.band .total',
  '.band .ls-head',
  '.band .proj',
  '.band .ls-hint',
  '.band .ind:has(> .shell, > .shell-static)',
  '.signoff > *',
].join(', ');

const STEP = 70; // ms between items that enter together
const MAX_STEPS = 6;
const RISE = 450; // ms per fade-and-rise
const CHAR = 32; // ms per typed character
const MAX_TYPE = 700; // longest a line may take to type
const CARET = 900; // one caret blink

/** Where the text starts inside the element and how wide one character cell is. Null if it wraps. */
function measure(el: HTMLElement) {
  const n = el.innerText.trim().length;
  if (n === 0) return null;
  const range = document.createRange();
  range.selectNodeContents(el);
  const rects = [...range.getClientRects()].filter((r) => r.width > 0);
  if (rects.length === 0) return null;
  const box = el.getBoundingClientRect();
  const top = Math.min(...rects.map((r) => r.top));
  if (rects.some((r) => r.top - top > 4)) return null; // more than one line: fade instead
  const left = Math.min(...rects.map((r) => r.left));
  const right = Math.max(...rects.map((r) => r.right));
  return { n, x: left - box.left, cw: (right - left) / n };
}

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };
    const done = (el: HTMLElement) => {
      el.removeAttribute('data-rv');
      el.removeAttribute('data-ty');
      for (const p of ['--rv-d', '--rv-n', '--rv-x', '--rv-cw', '--rv-dur']) el.style.removeProperty(p);
    };

    const io = new IntersectionObserver(
      (entries) => {
        const arriving = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));

        // One timeline per batch: a typed line plays first, then what follows it cascades in.
        let at = 0;
        let step = 0;
        for (const el of arriving) {
          io.unobserve(el);
          const m = el.dataset.ty === 'wait' ? measure(el) : null;
          if (m) {
            const dur = Math.min(MAX_TYPE, m.n * CHAR);
            el.style.setProperty('--rv-d', `${at}ms`);
            el.style.setProperty('--rv-n', String(m.n));
            el.style.setProperty('--rv-x', `${m.x}px`);
            el.style.setProperty('--rv-cw', `${m.cw}px`);
            el.style.setProperty('--rv-dur', `${dur}ms`);
            el.removeAttribute('data-rv');
            el.setAttribute('data-ty', 'go');
            later(at + dur + CARET * 2 + 50, () => done(el));
            at += dur + 120;
            step = 0;
          } else {
            const delay = at + Math.min(step++, MAX_STEPS) * STEP;
            el.removeAttribute('data-ty');
            el.style.setProperty('--rv-d', `${delay}ms`);
            el.setAttribute('data-rv', 'in');
            later(delay + RISE + 80, () => done(el));
          }
        }
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    );

    const items = [...document.querySelectorAll<HTMLElement>(ITEMS)].filter((el) => el.getBoundingClientRect().top > innerHeight * 0.92);
    for (const el of items) {
      if (el.matches(TYPED)) el.setAttribute('data-ty', 'wait');
      // typed lines that turn out to wrap fade instead; headings only fade, never move
      el.setAttribute('data-rv', el.matches('h1, h2') ? 'fade-wait' : 'wait');
      io.observe(el);
    }

    return () => {
      io.disconnect();
      timers.forEach(clearTimeout);
      items.forEach(done);
    };
  }, [pathname]);

  return null;
}
