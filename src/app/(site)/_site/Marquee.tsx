'use client';
import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from 'react';

const GAP = 48; // px between the end of the text and its repeat
const SPEED = 32; // px per second
const HOLD = 0.2; // share of each loop spent still at the start, so the start is readable

/**
 * One line of text that scrolls sideways, like a music app's song title, but only when it
 * doesn't fit. It holds still at the start, glides one full length, and loops seamlessly
 * (the second copy lands where the first began). Hover or focus pauses it.
 * With reduced motion (or before JS measures it) it stays still and ends in "…".
 */
export function Marquee({ children, label }: { children: ReactNode; label?: string }) {
  const box = useRef<HTMLSpanElement>(null);
  const text = useRef<HTMLSpanElement>(null);
  const [width, setWidth] = useState(0); // text width when it overflows, else 0

  useEffect(() => {
    const b = box.current;
    const t = text.current;
    if (!b || !t) return;
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    const measure = () => {
      const w = t.offsetWidth;
      setWidth(!still.matches && w > b.clientWidth + 1 ? w : 0);
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(b);
    ro.observe(t);
    still.addEventListener('change', measure);
    return () => {
      ro.disconnect();
      still.removeEventListener('change', measure);
    };
  }, []);

  const run = width > 0;
  const dist = width + GAP;
  const style = run
    ? ({
        '--mq-dist': `${dist}px`,
        '--mq-dur': `${dist / SPEED / (1 - HOLD)}s`,
        '--mq-gap': `${GAP}px`,
      } as CSSProperties)
    : undefined;

  return (
    <span ref={box} className={run ? 'mq run' : 'mq'} title={label}>
      <span className="mq-track" style={style}>
        <span className="mq-text">
          <span ref={text}>{children}</span>
        </span>
        {run ? (
          <span className="mq-text" aria-hidden="true" inert>
            {children}
          </span>
        ) : null}
      </span>
    </span>
  );
}
