'use client';

import { SECTION_KEY } from './SmoothScroll';
import { WaveLink } from './WaveLink';

/**
 * A link to a homepage section that keeps the address clean: it goes to `/` (no `#section`),
 * and the homepage then opens at that section (SmoothScroll reads the note left here).
 * Without JS it simply opens the homepage at the top.
 */
export function SectionLink({
  section,
  className,
  children,
}: {
  section: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <WaveLink
      href="/"
      scroll={false}
      className={className}
      onClick={() => {
        try {
          sessionStorage.setItem(SECTION_KEY, section);
        } catch {}
      }}
    >
      {children}
    </WaveLink>
  );
}
