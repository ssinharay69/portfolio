'use client';

import { useEffect, useRef } from 'react';
import { CHAR_MS, INK_MS, onEnter, willPlay } from './motion';
import { layOver } from './overlay';

/**
 * Text that writes itself in, reusable anywhere on the public site: `<Typed text="…" />`.
 *
 * The full text is rendered on the server, so no-JS readers, screen readers and search
 * engines always get all of it. With JS and full motion, text that starts below the screen is
 * written in once, when it scrolls into view (motion.ts): a wave runs along the line at one
 * fixed pace, and each character goes from a sideways smear to sharp (`ty-ink` in site.css).
 *
 * The real text is never touched: it stays in its place, see-through, and the wave is a copy laid
 * exactly over it, word by word. So lines can't wrap differently while it plays, and nothing moves
 * when the copy goes and the real text shows.
 */

/** Characters per step of the wave: two are too close together to tell apart, and halve the work. */
const CHUNK = 2;

/** The wave: a copy of the text in `el`, split into characters that appear one after the other. */
function writeOver(el: HTMLElement) {
  return layOver(el, (word, text, from) => {
    for (let i = 0; i < text.length; i += CHUNK) {
      const s = document.createElement('span');
      s.className = 'ty-ch';
      s.style.animationDelay = `${(from + i) * CHAR_MS}ms`;
      s.textContent = text.slice(i, i + CHUNK);
      word.append(s);
    }
  });
}

function Line({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !text || !willPlay(el)) return;

    let timer = 0;
    el.dataset.ty = 'wait';
    const stop = onEnter(el, (delay) => {
      timer = window.setTimeout(() => {
        el.dataset.ty = 'play';
        const wave = writeOver(el);
        timer = window.setTimeout(() => {
          wave.remove();
          delete el.dataset.ty;
        }, text.length * CHAR_MS + INK_MS + 50);
      }, delay);
    });

    return () => {
      stop();
      clearTimeout(timer);
      delete el.dataset.ty;
      el.querySelector('.ty-wave')?.remove();
    };
  }, [text]);

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}

/** Keyed by its text: the wave is added by hand, so new text starts from a new element. */
export function Typed(props: { text: string; className?: string }) {
  return <Line key={props.text} {...props} />;
}
