'use client';
import { useEffect, useRef } from 'react';

/**
 * Context-aware caret cursor, mouse only (touch and keyboard users never see it).
 * - over a link or button: a green label saying what a click does (open, compose, run…)
 * - inside the terminal: hidden, the terminal's own block caret takes over
 * - everywhere else, text included: a block that snaps to the character grid
 * Moves with transform only, so it never triggers layout.
 */
export function Cursor() {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const caret = ref.current;
    const root = caret?.closest('.df');
    if (!caret || !root || !matchMedia('(hover: hover) and (pointer: fine)').matches) return;
    root.classList.add('has-caret');
    const cw = 9;
    const ch = 19;
    const setMode = (m: string) => (caret.className = `caret ${m}`);
    const verb = (el: Element) => {
      if (el.classList.contains('shell-min')) return el.getAttribute('aria-expanded') === 'true' ? 'minimise' : 'restore';
      if (el.closest('.lights')) return el.classList.contains('l-close') ? 'close' : el.classList.contains('l-min') ? 'minimise' : el.getAttribute('aria-pressed') === 'true' ? 'exit full screen' : 'full screen';
      if (el.closest('.chips')) return 'run';
      if (el.classList.contains('filter')) return 'filter';
      if (el.classList.contains('theme-sw')) return 'switch';
      if (el.tagName === 'BUTTON' || el.tagName === 'SUMMARY') return 'details';
      const href = (el as HTMLAnchorElement).href ?? '';
      if (href.startsWith('mailto:')) return 'compose';
      return 'open';
    };
    const move = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const t = e.target as Element;
      const x = e.clientX;
      const y = e.clientY;
      const a = t.closest('a, button, summary');
      if (a) {
        setMode('wide');
        caret.textContent = verb(a);
        caret.style.transform = `translate(${x + 12}px, ${y - 8}px)`;
        return;
      }
      caret.textContent = '';
      if (t.closest('.shell')) return void setMode('off');
      setMode('');
      caret.style.transform = `translate(${Math.floor(x / cw) * cw}px, ${Math.floor(y / ch) * ch}px)`;
    };
    const leave = () => setMode('off');
    addEventListener('pointermove', move, { passive: true });
    document.documentElement.addEventListener('pointerleave', leave);
    return () => {
      root.classList.remove('has-caret');
      removeEventListener('pointermove', move);
      document.documentElement.removeEventListener('pointerleave', leave);
    };
  }, []);

  return <div ref={ref} className="caret off" aria-hidden="true" />;
}
