'use client';
import { useEffect, useState } from 'react';

/** vim's ruler: Top at the start, Bot at the end, All when nothing scrolls, else the percent read. */
function read(): string {
  const max = document.documentElement.scrollHeight - window.innerHeight;
  if (max <= 4) return 'All';
  const y = window.scrollY;
  if (y <= 4) return 'Top';
  if (y >= max - 4) return 'Bot';
  return `${Math.round((y / max) * 100)}%`;
}

/**
 * The status bar's scroll position, like vim's ruler, so visitors can see there's more page left.
 * Updates once per frame while scrolling (works with the smooth scroll, which moves the window).
 * Without JS it shows nothing.
 */
export function ScrollPos() {
  const [pos, setPos] = useState('');

  useEffect(() => {
    let frame = 0;
    const update = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setPos(read()));
    };
    update();
    window.addEventListener('scroll', update, { passive: true });
    window.addEventListener('resize', update);
    const ro = new ResizeObserver(update); // content that types in or loads late changes the height
    ro.observe(document.body);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('scroll', update);
      window.removeEventListener('resize', update);
      ro.disconnect();
    };
  }, []);

  if (!pos) return null;
  const more = pos !== 'Bot' && pos !== 'All';
  return (
    <span className={more ? 'pos more' : 'pos'} title={more ? 'more below' : undefined}>
      {pos}
      {more ? (
        <span className="arr" aria-hidden="true">
          ↓
        </span>
      ) : null}
    </span>
  );
}
