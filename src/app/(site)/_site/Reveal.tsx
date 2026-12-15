'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Scroll-in reveal: section content fades and rises a little the first time it enters the
 * screen, and items that arrive together (projects, jobs, results) come in one after another.
 *
 * Content is rendered visible on the server, so no-JS readers see everything. With JS, only
 * items still below the fold are hidden (marked `data-rv`), so nothing on screen flickers.
 * Each item animates once, then the mark is removed so its own hover styles come back.
 * Headings only fade: they are scroll-snap targets, and a transform would move their box.
 * Reduced motion skips it entirely. Touch works the same as mouse.
 */

const ITEMS = [
  '.band > h2',
  '.band .page-title',
  '.band .ind > p',
  '.band .results .metric',
  '.band .results .what',
  '.band .commit',
  '.band dl.ind > div',
  '.band .cmd',
  '.band .total',
  '.band .ls-head',
  '.band .proj',
  '.band .ls-hint',
  '.band .ind:has(> .shell, > .shell-static)',
  '.signoff > *',
].join(', ');

const STEP = 70; // ms between items that enter together
const MAX_STEPS = 6;
const DURATION = 450;

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    const timers = new Set<number>();
    const done = (el: HTMLElement) => {
      el.removeAttribute('data-rv');
      el.style.removeProperty('--rv-d');
    };

    const io = new IntersectionObserver(
      (entries) => {
        const arriving = entries
          .filter((e) => e.isIntersecting)
          .map((e) => e.target as HTMLElement)
          .sort((a, b) => (a.compareDocumentPosition(b) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1));
        arriving.forEach((el, i) => {
          io.unobserve(el);
          const delay = Math.min(i, MAX_STEPS) * STEP;
          el.style.setProperty('--rv-d', `${delay}ms`);
          el.setAttribute('data-rv', el.dataset.rv === 'fade-wait' ? 'fade-in' : 'in');
          const t = window.setTimeout(() => {
            timers.delete(t);
            done(el);
          }, delay + DURATION + 80);
          timers.add(t);
        });
      },
      { rootMargin: '0px 0px -8% 0px', threshold: 0 },
    );

    const items = [...document.querySelectorAll<HTMLElement>(ITEMS)].filter((el) => el.getBoundingClientRect().top > innerHeight * 0.92);
    for (const el of items) {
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
