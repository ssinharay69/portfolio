'use client';
import { useEffect, useState } from 'react';

/** Longest the boot screen waits for slow images or fonts before showing the page anyway. */
const MAX_WAIT = 8000;

/**
 * Boot screen for a full page load: a terminal-style loader over the page until the page is
 * ready, so a slow network never shows half-built UI. It is in the server HTML, so it covers the
 * page from the first paint; it hides once React has hydrated (this effect runs), the window
 * `load` event has fired (images, scripts, styles) and the fonts are in.
 *
 * - Fast loads: its text only fades in after a short delay, so a quick load never flashes it.
 * - Link navigation: the site layout stays mounted, so it never shows again until a full reload.
 * - Scroll is held while it shows, so the scroll-in typing (Typed.tsx) can't start behind it.
 * - No JS: a <noscript> rule in the layout hides it. JS that never arrives: CSS hides it after 12s.
 * - Reduced motion: no fade or bar sweep, it just goes.
 */
export function Boot() {
  const [phase, setPhase] = useState<'on' | 'out' | 'gone'>('on');

  useEffect(() => {
    if (phase !== 'on') return;
    let done = false;
    const block = (e: Event) => {
      e.preventDefault();
      e.stopPropagation(); // keeps the wheel from reaching Lenis (SmoothScroll)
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

    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else addEventListener('load', () => resolve(), { once: true });
    });
    const fonts = document.fonts?.ready ?? Promise.resolve();
    const finish = () => {
      if (done) return;
      done = true;
      setPhase(matchMedia('(prefers-reduced-motion: reduce)').matches ? 'gone' : 'out');
    };
    Promise.all([loaded, fonts]).then(finish);
    const cap = window.setTimeout(finish, MAX_WAIT);

    return () => {
      done = true;
      clearTimeout(cap);
      root.style.overflow = overflow;
      removeEventListener('wheel', block, opts);
      removeEventListener('touchmove', block, opts);
      removeEventListener('keydown', keys, opts);
    };
  }, [phase]);

  if (phase === 'gone') return null;
  return (
    <div
      className={phase === 'out' ? 'boot out' : 'boot'}
      role="status"
      aria-live="polite"
      onTransitionEnd={() => setPhase('gone')}
    >
      <div className="boot-box">
        <p className="boot-cmd">
          <span className="boot-ps">$</span> ./devfolio --boot
        </p>
        <p className="boot-bar" aria-hidden="true">
          [<span className="boot-track" />]
        </p>
        <p className="boot-note">loading the page…</p>
      </div>
    </div>
  );
}
