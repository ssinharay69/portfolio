'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import Lenis from 'lenis';

/**
 * Smooth wheel scrolling with a soft snap to each section.
 *
 * Snap points are the top of the page and every section heading (`.band h2`), placed below
 * the sticky man-page header by the heading's own `scroll-margin-top`. When the wheel settles,
 * the page glides on to the next heading in the direction of travel: a section shorter than
 * the screen moves as one page, a longer one only snaps near its end. It never pulls back.
 *
 * Only runs with a mouse or trackpad and full motion. Touch, reduced motion and no-JS keep
 * the browser's own scrolling with no snap (site.css adds `scroll-behavior: smooth` for anchor jumps).
 * Elements marked `data-lenis-prevent` (the terminal output) scroll on their own.
 */

let lenis: Lenis | null = null;

/**
 * A full load (reload, or arriving from another site) starts at the top of the page, like the
 * once-per-load typing. The browser's scroll memory is switched off as the page unloads, so a
 * reload doesn't put you back mid-page, and switched on again once loaded, so back and forward
 * inside the site still return to where you were.
 */
if (typeof window !== 'undefined') {
  addEventListener('pagehide', () => (history.scrollRestoration = 'manual'));
  // Some browsers (iOS Safari) restore the old position anyway. Undo it before the typing
  // decides what is already on screen, or text left on screen (the sign-off) never types.
  const nav = performance.getEntriesByType('navigation')[0] as
    | PerformanceNavigationTiming
    | undefined;
  if (nav && nav.type !== 'navigate' && !location.hash) {
    history.scrollRestoration = 'manual';
    scrollTo(0, 0);
  }
  const restore = () => setTimeout(() => (history.scrollRestoration = 'auto'), 100);
  addEventListener('pageshow', (e) => e.persisted && restore());
  if (document.readyState === 'complete') restore();
  else addEventListener('load', restore, { once: true });
}

/** Where a SectionLink asks the homepage to open, kept for one navigation. */
export const SECTION_KEY = 'df:section';

/** Open the homepage at the section a SectionLink asked for, at once, with no `#` in the address. */
function openAtSection() {
  let id: string | null = null;
  try {
    id = sessionStorage.getItem(SECTION_KEY);
    sessionStorage.removeItem(SECTION_KEY);
  } catch {}
  const el = id ? document.getElementById(id) : null;
  if (!el) return;
  const margin = parseFloat(getComputedStyle(el).scrollMarginTop || '0');
  scrollTo({ top: el.getBoundingClientRect().top + scrollY - margin, behavior: 'instant' });
}
const ease = (x: number) => 1 - Math.pow(1 - x, 3);
/** The section snap: starts and lands softly, so it settles rather than locks. */
const soothe = (x: number) => -(Math.cos(Math.PI * x) - 1) / 2;

/** Scroll to an element through Lenis when it is running, else natively. */
export function scrollToId(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  if (lenis) {
    lenis.scrollTo(el, { duration: 1.1, easing: ease }); // Lenis leaves room for scroll-margin-top itself
    return;
  }
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  el.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
}

/** Scroll to the top or the very end of the page. */
export function scrollToEdge(edge: 'top' | 'end') {
  const top = edge === 'top' ? 0 : document.documentElement.scrollHeight - innerHeight;
  if (lenis) return void lenis.scrollTo(top, { duration: 1.1, easing: ease });
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  scrollTo({ top, behavior: reduce ? 'instant' : 'smooth' });
}

export function SmoothScroll() {
  const pathname = usePathname();

  useEffect(() => {
    if (pathname === '/') openAtSection();

    const fine = matchMedia('(hover: hover) and (pointer: fine)').matches;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (!fine || reduce) return;

    const l = new Lenis({ autoRaf: true, lerp: 0.08, wheelMultiplier: 1 });
    lenis = l;

    // Snap points: the page top, each heading and the sign-off, sitting below the sticky header.
    let points: number[] = [0];
    const place = () => {
      const y = l.scroll;
      const next = [0];
      document.querySelectorAll<HTMLElement>('.band h2, .signoff').forEach((h) => {
        const margin = parseFloat(getComputedStyle(h).scrollMarginTop || '0');
        next.push(Math.min(l.limit, Math.round(h.getBoundingClientRect().top + y - margin)));
      });
      points = [...new Set(next)].sort((a, b) => a - b);
    };

    // When the wheel settles, glide on to the next heading in the direction of travel.
    // Never pulls back against the user, and leaves long sections free to read.
    let dir = 0;
    let timer = 0;
    const settle = () => {
      const t = l.targetScroll;
      const ahead = dir > 0 ? points.find((v) => v > t + 2) : points.findLast((v) => v < t - 2);
      const behind = dir > 0 ? points.findLast((v) => v <= t + 2) : points.find((v) => v >= t - 2);
      if (ahead === undefined) return;
      // a section shorter than the screen moves as one page; a longer one only snaps near its end
      const gap = behind === undefined ? Infinity : Math.abs(ahead - behind);
      // the hero fills the screen, so it always moves as one page, both ways
      const hero = ahead === 0 || behind === 0;
      if (!hero && gap > innerHeight * 0.9 && Math.abs(ahead - t) > innerHeight * 0.3) return;
      l.scrollTo(ahead, { duration: 1.4, easing: soothe });
    };
    const offWheel = l.on('virtual-scroll', (e) => {
      if (e.event.type !== 'wheel') return;
      if ((e.event.target as Element | null)?.closest?.('[data-lenis-prevent]')) return;
      if (e.deltaY) dir = Math.sign(e.deltaY);
      clearTimeout(timer);
      timer = window.setTimeout(settle, 220);
    });

    place();
    const ro = new ResizeObserver(() => {
      l.resize();
      place();
    });
    ro.observe(document.body);

    return () => {
      clearTimeout(timer);
      offWheel();
      ro.disconnect();
      l.destroy();
      if (lenis === l) lenis = null;
    };
  }, [pathname]);

  return null;
}
