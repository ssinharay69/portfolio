'use client';

import { type MouseEvent, type ReactNode, useRef } from 'react';
import { slide } from './drawer';

/**
 * One job in History: a native <details>, so it opens and closes with no JavaScript at all.
 * With JS its body slides open and shut like a drawer, and the line to the next job stretches with it.
 */
export function JobDrawer({ children }: { children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);

  const toggle = (e: MouseEvent) => {
    const job = ref.current;
    const body = job?.querySelector<HTMLElement>('.body');
    if (!job || !body || !(e.target as Element).closest('summary')) return;
    e.preventDefault();
    const open = !job.open || job.hasAttribute('data-closing');
    job.open = true; // stays open until the drawer is shut
    job.toggleAttribute('data-closing', !open); // the label turns back to [+] at once (site.css)
    slide(body, open, () => {
      if (open) return;
      job.open = false;
      job.removeAttribute('data-closing');
    });
  };

  return (
    <details className="commit" ref={ref} onClick={toggle}>
      {children}
    </details>
  );
}
