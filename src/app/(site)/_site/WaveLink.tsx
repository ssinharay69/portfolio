'use client';

import { useEffect } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { sweep } from '@/lib/theme/sweep';

const WAIT_MS = 2500; // a slow page: stop holding the old picture and let it arrive on its own

let arrived: (() => void) | null = null;

/** Tells a waiting wave that the next page is on screen. Sits in the site layout, after SmoothScroll. */
export function WaveArrival() {
  const pathname = usePathname();
  useEffect(() => {
    // one step later, so the page has also been scrolled to its place (SmoothScroll, Next's own scroll to top)
    const t = setTimeout(() => {
      arrived?.();
      arrived = null;
    });
    return () => clearTimeout(t);
  }, [pathname]);
  return null;
}

/**
 * A link whose page arrives behind the theme switch's wave, which starts from the link itself.
 * Opening in a new tab, reduced motion, browsers without View Transitions and no JS get the plain link.
 */
export function WaveLink({ onClick, href, scroll, ...rest }: Omit<React.ComponentProps<typeof Link>, 'href'> & { href: string }) {
  const router = useRouter();
  return (
    <Link
      {...rest}
      href={href}
      scroll={scroll}
      onClick={(e) => {
        onClick?.(e);
        if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
        if (!document.startViewTransition || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
        const go = () =>
          new Promise<void>((done) => {
            arrived = done;
            setTimeout(done, WAIT_MS);
            router.push(href, { scroll });
          });
        if (sweep(go, e.currentTarget)) e.preventDefault();
      }}
    />
  );
}
