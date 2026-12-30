'use client';
import { useEffect } from 'react';
import { BREAK_MS, leaveBoot, waitForHero, type Seats } from './handoff';

/** Longest the boot screen waits for slow images or fonts before showing the page anyway. */
const MAX_WAIT = 8000;
/** How long "ready" stays up before the fade, when the boot screen was visible at all. */
const HOLD = 300;
/** Longest the finished boot screen waits for the hero mark, so its text can turn into it. */
const HERO_WAIT = 1500;

/**
 * Take the boot text apart: a copy with every character in its own span, each fading at a random
 * moment, while the box and the page colour behind it clear. Returns where the characters were.
 */
function breakApart(box: HTMLElement): Seats {
  const text = box.firstElementChild as HTMLElement;
  const copy = text.cloneNode(true) as HTMLElement;
  copy.setAttribute('aria-hidden', 'true');
  const walk = document.createTreeWalker(copy, NodeFilter.SHOW_TEXT);
  const nodes: Text[] = [];
  while (walk.nextNode()) nodes.push(walk.currentNode as Text);
  const chars: HTMLElement[] = [];
  for (const node of nodes) {
    const parts = document.createDocumentFragment();
    for (const ch of node.data) {
      if (!ch.trim()) {
        parts.append(ch);
        continue;
      }
      const el = document.createElement('span');
      el.className = 'boot-ch';
      el.textContent = ch;
      el.style.animationDelay = `${Math.round(Math.random() * (BREAK_MS - 300))}ms`;
      chars.push(el);
      parts.append(el);
    }
    node.replaceWith(parts);
  }
  text.replaceWith(copy);
  const seats: number[] = [];
  for (const el of chars) {
    const r = el.getBoundingClientRect();
    if (r.width) seats.push(r.left, r.top + r.height / 2);
  }
  box.classList.add('break');
  return new Float32Array(seats);
}

declare global {
  interface Window {
    __dfBoot?: { finish: () => void };
  }
}

/**
 * Hides the boot screen (Boot.tsx) once React has hydrated (this effect runs), the window `load`
 * event has fired and the fonts are in, with a cap. Holds scroll meanwhile, so the scroll-in motion
 * (motion.ts) can't start behind it, including the wheel that Lenis (SmoothScroll) listens to.
 *
 * On the homepage it then turns into the hero mark (handoff.ts). When the mark isn't ready in time,
 * or on other pages, it fades. With reduced motion, or when the load was too quick to show it, it just goes.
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
    let off = false;
    const finish = () => {
      if (box.dataset.done) return;
      box.dataset.done = '1';
      window.__dfBoot?.finish();
      const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
      // its text fades in after 250ms (site.css): a load quicker than that just shows the page
      const shown = getComputedStyle(box.firstElementChild!).opacity !== '0';
      const go = (toMark: boolean) => {
        release();
        if (toMark) {
          leaveBoot(breakApart(box));
          hold = window.setTimeout(() => (box.hidden = true), BREAK_MS + 100);
          return;
        }
        leaveBoot(null);
        if (reduce) box.hidden = true;
        else {
          box.addEventListener('transitionend', () => (box.hidden = true), { once: true });
          box.classList.add('out');
        }
      };
      const mark = document.querySelector('.ascii-canvas')?.getBoundingClientRect();
      const inView = mark && mark.bottom > 0 && mark.top < document.documentElement.clientHeight;
      hold = window.setTimeout(
        () => {
          if (shown && !reduce && inView) waitForHero(HERO_WAIT).then((ok) => !off && go(ok));
          else go(false);
        },
        shown && !reduce ? HOLD : 0,
      );
    };
    const loaded = new Promise<void>((resolve) => {
      if (document.readyState === 'complete') resolve();
      else addEventListener('load', () => resolve(), { once: true });
    });
    Promise.all([loaded, document.fonts?.ready]).then(finish);
    const cap = window.setTimeout(finish, MAX_WAIT);

    return () => {
      off = true;
      clearTimeout(cap);
      clearTimeout(hold);
      release();
    };
  }, []);
  return null;
}
