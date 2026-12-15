'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { arrive, enqueue } from './Typed';

/**
 * Sections fade in, once per page load, the first time they scroll into view: each block
 * waits its turn in the typing queue (Typed.tsx), so it appears after its heading has typed
 * and the text inside it then types itself in. Blocks fade and rise a little; the sign-off
 * only fades, because it is a scroll-snap target (mouse and trackpad).
 *
 * Content is rendered visible on the server, so no-JS readers see everything. With JS, only
 * blocks still below the fold are hidden, so nothing on screen flickers, and the marks are
 * removed once a block is in. Reduced motion skips it. Touch works the same as mouse.
 * It plays once per full page load: going back to a page by a link shows it as it was.
 */

const RISE = '.band > .ind, .band > dl.ind, .band.plain .ls, .band.plain .cmd, .band.plain .total';
const FADE = '.signoff > *';
const DURATION = 800;

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (!arrive(pathname)) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;

    const timers = new Set<number>();
    const done = (el: HTMLElement) => el.removeAttribute('data-rv');
    const later = (ms: number, fn: () => void) => {
      const t = window.setTimeout(() => {
        timers.delete(t);
        fn();
      }, ms);
      timers.add(t);
    };

    const items = [...document.querySelectorAll<HTMLElement>(`${RISE}, ${FADE}`)].filter(
      (el) => el.getBoundingClientRect().top > innerHeight * 0.9,
    );
    const stops = items.map((el) => {
      el.setAttribute('data-rv', el.matches(FADE) ? 'fade' : 'rise');
      return enqueue(el, {
        kind: 'fade',
        chars: 0,
        run: (delay) =>
          later(delay, () => {
            el.setAttribute('data-rv', 'in');
            later(DURATION + 100, () => done(el));
          }),
      });
    });

    return () => {
      stops.forEach((stop) => stop());
      timers.forEach(clearTimeout);
      items.forEach(done);
    };
  }, [pathname]);

  return null;
}
