'use client';
import { useEffect, useRef } from 'react';
import { enqueue, seenBefore } from './Typed';

type Format = 'ms' | 'pct-down' | 'pct-up' | null;

/** Which number style the final value uses: "602ms"/"1.88s", "−30%", "+40%". */
function formatOf(value: string): Format {
  if (/ms$|\ds$/.test(value)) return 'ms';
  if (/^[−-]\d.*%$/.test(value)) return 'pct-down';
  if (/^\+\d.*%$/.test(value)) return 'pct-up';
  return null;
}

function show(f: Format, v: number) {
  if (f === 'ms') return v >= 1000 ? `${(v / 1000).toFixed(2)}s` : `${Math.round(v)}ms`;
  if (f === 'pct-down') return `−${Math.round(v)}%`;
  return `+${Math.round(v)}%`;
}

/**
 * The final value is rendered on the server, so it reads correctly without JS or with
 * reduced motion. With JS it counts from `from` to `to` once, in its turn in the page's
 * typing queue (Typed.tsx), so it runs with the section's output.
 */
export function CountUp({ value, from, to }: { value: string; from: number | null; to: number | null }) {
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const el = ref.current;
    const f = formatOf(value);
    if (!el || f === null || from === null || to === null) return;
    if (matchMedia('(prefers-reduced-motion: reduce)').matches || !('IntersectionObserver' in window)) return;
    if (seenBefore()) return;
    el.style.visibility = 'hidden'; // a blank until its turn, then it counts up from `from`
    el.dataset.ty = 'wait'; // its `was …` note waits with it (site.css)
    let raf = 0;
    let timer = 0;
    // counts in its turn with the section's typed output
    const stop = enqueue(el, {
      kind: 'out',
      chars: 30,
      run: (delay) => {
        timer = window.setTimeout(() => {
          el.textContent = show(f, from);
          el.style.visibility = '';
          delete el.dataset.ty;
          const t0 = performance.now();
          const step = (now: number) => {
            const k = Math.min(1, (now - t0) / 1200);
            el.textContent = show(f, from + (to - from) * (1 - Math.pow(1 - k, 3)));
            if (k < 1) raf = requestAnimationFrame(step);
            else el.textContent = value; // land on the exact stored text
          };
          raf = requestAnimationFrame(step);
        }, delay);
      },
    });
    return () => {
      stop();
      clearTimeout(timer);
      el.style.visibility = '';
      delete el.dataset.ty;
      cancelAnimationFrame(raf);
      el.textContent = value;
    };
  }, [value, from, to]);

  return <span ref={ref}>{value}</span>;
}
