import { layOver } from './overlay';

/** What the letters shuffle through: the hero mark's characters and a few from code. */
const GLYPHS = '#*+x%@&$?!<>=/\\|01';
const STEP_MS = 40; // how often a shuffling letter changes
const FIRST_MS = 160; // everything shuffles this long before the first letter settles
const LAST_MS = 640; // when the last letter settles, however long the text is

/**
 * Text that decodes: every letter shuffles, then they settle from left to right. Plays on a copy
 * over the real text (overlay.ts), so nothing moves and screen readers never hear the shuffle.
 * Does nothing with reduced motion, or while the text is still writing itself in or decoding.
 */
export function decode(el: HTMLElement) {
  if (el.dataset.ty || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const total = el.textContent?.length ?? 0;
  if (!total) return;
  el.dataset.ty = 'play'; // before the copy goes in: it is placed relative to `el` (site.css)
  const words: { text: string; from: number; done: HTMLElement; rest: HTMLElement }[] = [];
  const copy = layOver(el, (word, text, from) => {
    const done = document.createElement('span');
    const rest = document.createElement('span');
    rest.className = 'decoding';
    word.append(done, rest);
    words.push({ text, from, done, rest });
  });
  const start = performance.now();
  let drawn = -1;
  const draw = (now: number) => {
    const t = now - start;
    if (t >= LAST_MS || !copy.isConnected) {
      copy.remove();
      delete el.dataset.ty;
      return;
    }
    requestAnimationFrame(draw);
    const step = Math.floor(t / STEP_MS);
    if (step === drawn) return;
    drawn = step;
    const settled = Math.floor((Math.max(0, t - FIRST_MS) / (LAST_MS - FIRST_MS)) * total);
    for (const { text, from, done, rest } of words) {
      const n = Math.min(text.length, Math.max(0, settled - from));
      done.textContent = text.slice(0, n);
      rest.textContent = Array.from(text.slice(n), () => GLYPHS[Math.floor(Math.random() * GLYPHS.length)]).join('');
    }
  };
  draw(start);
}
