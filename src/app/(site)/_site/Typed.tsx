'use client';

import { useEffect, useRef } from 'react';
import { CHAR_MS, INK_MS, onEnter, willPlay } from './motion';

/**
 * Text that writes itself in, reusable anywhere on the public site: `<Typed text="…" />`.
 *
 * The full text is rendered on the server, so no-JS readers, screen readers and search
 * engines always get all of it. With JS and full motion, text that starts below the screen is
 * written in once, when it scrolls into view (motion.ts): a wave runs along the line at one
 * fixed pace, and each character goes from a sideways smear to sharp (`ty-ink` in site.css).
 * Every character keeps its place throughout, so lines wrap as they will at the end and
 * nothing on the page moves.
 */

/** Characters per step of the wave: two are too close together to tell apart, and halve the work. */
const CHUNK = 2;

function Line({ text, className }: { text: string; className?: string }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el || !text || !willPlay(el)) return;

    let timer = 0;
    el.dataset.ty = 'wait';
    const stop = onEnter(el, (delay) => {
      timer = window.setTimeout(() => {
        const chars = [...text];
        const wave = document.createDocumentFragment();
        for (let i = 0; i < chars.length; i += CHUNK) {
          const s = document.createElement('span');
          s.className = 'ty-ch';
          s.style.animationDelay = `${i * CHAR_MS}ms`;
          s.textContent = chars.slice(i, i + CHUNK).join('');
          wave.append(s);
        }
        el.replaceChildren(wave);
        delete el.dataset.ty;
        timer = window.setTimeout(() => (el.textContent = text), chars.length * CHAR_MS + INK_MS + 50);
      }, delay);
    });

    return () => {
      stop();
      clearTimeout(timer);
      delete el.dataset.ty;
      el.textContent = text;
    };
  }, [text]);

  return (
    <span ref={ref} className={className}>
      {text}
    </span>
  );
}

/** Keyed by its text: the wave replaces the text node by hand, so new text starts from a new element. */
export function Typed(props: { text: string; className?: string }) {
  return <Line key={props.text} {...props} />;
}
