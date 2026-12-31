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
 *
 * The real text is never touched: it stays in its place, see-through, and the wave is a copy laid
 * exactly over it, word by word. So lines can't wrap differently while it plays, and nothing moves
 * when the copy goes and the real text shows.
 */

/** Characters per step of the wave: two are too close together to tell apart, and halve the work. */
const CHUNK = 2;

/** Lay the wave over the text in `el`: each word at the spot its real one has. Returns the copy. */
function writeOver(el: HTMLElement) {
  const node = el.firstChild as Text;
  const text = node.data;
  const range = document.createRange();
  const rectsOf = (from: number, to: number) => {
    range.setStart(node, from);
    range.setEnd(node, to);
    return range.getClientRects();
  };
  // each word's place; one that is itself broken over two lines (at a hyphen, say) counts as two
  const words: { from: number; to: number; box: DOMRect }[] = [];
  for (const m of text.matchAll(/\S+/g)) {
    const end = m.index + m[0].length;
    let from = m.index;
    if (rectsOf(from, end).length > 1) {
      for (let i = from + 1; i < end; i++) {
        if (rectsOf(from, i + 1).length < 2) continue;
        words.push({ from, to: i, box: rectsOf(from, i)[0] });
        from = i;
      }
    }
    const box = rectsOf(from, end)[0];
    if (box) words.push({ from, to: end, box });
  }

  const wave = document.createElement('span');
  wave.className = 'ty-wave';
  wave.setAttribute('aria-hidden', 'true');
  el.append(wave);
  const origin = wave.getBoundingClientRect();
  for (const { from, to, box } of words) {
    const word = document.createElement('span');
    word.className = 'ty-word';
    word.style.cssText = `left:${box.left - origin.left}px;top:${box.top - origin.top}px;line-height:${box.height}px`;
    for (let i = from; i < to; i += CHUNK) {
      const s = document.createElement('span');
      s.className = 'ty-ch';
      s.style.animationDelay = `${i * CHAR_MS}ms`;
      s.textContent = text.slice(i, Math.min(i + CHUNK, to));
      word.append(s);
    }
    wave.append(word);
  }
  return wave;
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
