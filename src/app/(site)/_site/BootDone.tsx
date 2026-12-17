'use client';
import { useEffect } from 'react';

/** Longest the boot screen waits for slow images or fonts before showing the page anyway. */
const MAX_WAIT = 8000;
/** How long "ready" stays up before the fade, when the boot screen was visible at all. */
const HOLD = 300;

declare global {
  interface Window {
    __dfBoot?: { finish: () => void };
  }
}

/**
 * Hides the boot screen (Boot.tsx) once React has hydrated (this effect runs), the window `load`
 * event has fired and the fonts are in, with a cap. Holds scroll meanwhile, so the scroll-in typing
 * (Typed.tsx) can't start behind it, including the wheel that Lenis (SmoothScroll) listens to.
 */
export function BootDone() {
  useEffect(() => {
    const box = document.getElementById('df-boot');
    if (!box || box.dataset.done) return;
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const keys = (e: KeyboardEvent) => {
      if (['ArrowDown', 'ArrowUp', 'PageDown', 'PageUp', 'Home', 'End', ' '].includes(e.key)) block(e);
    };
    const opts = { capture: true, passive: false } as const;
    const root = document.documentElement;
    const overflow = root.style.overflow;
    root.style.overflow = 'hidden';
    addEventListener('wheel', block, opts);
    addEventListener('touchmove', block, opts);
    addEventListener('keydown', keys, opts);
    const release = () => {
      root.style.overflow = overflow;
      removeEventListener('wheel', block, opts);
      removeEventListener('touchmove', block, opts);
      removeEventListener('keydown', keys, opts);
    };

    let hold = 0;
    const finish = () => {
      if (box.dataset.done) return;
      box.dataset.done = '1';
      window.__dfBoot?.finish();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // its text fades in after 250ms (site.css): a load quicker than that just shows the page
      const shown = getComputedStyle(box.firstElementChild!).opacity !== '0';
      hold = window.setTimeout(() => {
        release();
        if (reduce) box.hidden = true;
        else {
          box.addEventListener('transitionend', () => (box.hidden = true), { once: true });
          box.classList.add('out');
        }
      }, shown && !reduce ? HOLD : 0);
    };
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else addEventListener('load', () => resolve(), { once: true });
    });
    Promise.all([loaded, document.fonts?.ready]).then(finish);
    const cap = window.setTimeout(finish, MAX_WAIT);

    return () => {
      clearTimeout(cap);
      clearTimeout(hold);
      release();
    };
  }, []);
  return null;
}
