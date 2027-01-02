'use client';

import { useEffect } from 'react';
import { usePathname } from 'next/navigation';
import { enqueue } from './SignOffTyped';
import { FADES, ROWS, arrive, onEnter, willPlay } from './motion';

/**
 * Moves the rows of the page in as their text is written (motion.ts decides when). Rows fade
 * and rise a little; jobs in History open downwards like a drawer, after a line has dropped to
 * them from the job above; the sign-off only fades, in
 * turn with its own typing (SignOffTyped.tsx).
 *
 * Content is rendered visible on the server, so no-JS readers see everything. With JS, only
 * rows still below the screen are hidden, so nothing on screen flickers, and the marks are
 * removed once a row is in. Reduced motion skips it. Touch works the same as mouse.
 */

/** Longer than any transition or animation on `data-rv` in site.css. */
const DONE = 900;

export function Reveal() {
  const pathname = usePathname();

  useEffect(() => {
    if (!arrive(pathname)) return;

    const timers = new Set<number>();
    const later = (ms: number, fn: () => void) => timers.add(window.setTimeout(fn, ms));
    const done = (el: HTMLElement) => el.removeAttribute('data-rv');

    const items = [...document.querySelectorAll<HTMLElement>(`${ROWS}, ${FADES}`)].filter(willPlay);
    const stops = items.map((el) => {
      const job = el.matches('.commit');
      el.setAttribute('data-rv', job ? 'drawer' : el.matches(FADES) ? 'fade' : 'rise');
      // the line that leads here from the job above waits with it
      const prev = job ? el.previousElementSibling : null;
      if (prev?.matches('.commit')) prev.setAttribute('data-line', 'wait');
      const run = (delay: number) =>
        later(delay, () => {
          el.setAttribute('data-rv', job ? 'open' : 'in');
          later(DONE, () => done(el));
        });
      return el.matches(FADES) ? enqueue(el, { kind: 'fade', chars: 0, run }) : onEnter(el, run);
    });

    return () => {
      stops.forEach((stop) => stop());
      timers.forEach(clearTimeout);
      items.forEach(done);
      document.querySelectorAll('.commit[data-line]').forEach((el) => el.removeAttribute('data-line'));
    };
  }, [pathname]);

  return null;
}
