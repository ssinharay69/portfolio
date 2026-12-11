'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Counts one page view per page, privately:
 * - no cookie, no ID, no IP stored: just the page path, where the visitor came from (the site's
 *   host only, first page only) and a rough device type;
 * - skipped entirely when analytics is off in Settings, and for visitors whose browser asks not
 *   to be tracked (Do Not Track / Global Privacy Control);
 * - sent with navigator.sendBeacon, which never delays the page and survives navigating away.
 */
function device(): 'desktop' | 'phone' | 'tablet' {
  if (!matchMedia('(pointer: coarse)').matches) return 'desktop';
  const short = Math.min(screen.width, screen.height);
  return short < 600 ? 'phone' : 'tablet';
}

function externalReferrer() {
  try {
    const host = new URL(document.referrer).hostname.replace(/^www\./, '');
    return host && host !== location.hostname ? host : null;
  } catch {
    return null;
  }
}

// the last view sent: React may run an effect twice for one page (dev mode, re-mounts)
let lastSent = { path: '', at: 0 };

export function Beacon({ enabled }: { enabled: boolean }) {
  const path = usePathname();
  const first = useRef(true);

  useEffect(() => {
    if (!enabled) return;
    const nav = navigator as Navigator & { globalPrivacyControl?: boolean };
    if (nav.doNotTrack === '1' || nav.globalPrivacyControl) return;
    if (lastSent.path === path && Date.now() - lastSent.at < 2000) return;
    lastSent = { path, at: Date.now() };
    const body = JSON.stringify({
      path,
      referrer: first.current ? externalReferrer() : null,
      device: device(),
    });
    first.current = false;
    if (!navigator.sendBeacon?.('/api/track', new Blob([body], { type: 'application/json' }))) {
      fetch('/api/track', {
        method: 'POST',
        body,
        keepalive: true,
        headers: { 'Content-Type': 'application/json' },
      }).catch(() => {});
    }
  }, [enabled, path]);

  return null;
}
