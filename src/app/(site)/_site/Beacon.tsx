'use client';
import { useEffect, useRef } from 'react';
import { usePathname } from 'next/navigation';

/**
 * Counts one page view per page, privately:
 * - no cookie, no ID, no IP stored: just the page path, where the visitor came from (a ?ref= tag
 *   or the referring site's host, first page only) and a rough device type;
 * - skipped entirely when analytics is off in Settings, and for visitors whose browser asks not
 *   to be tracked (Do Not Track / Global Privacy Control);
 * - sent with navigator.sendBeacon, which never delays the page and survives navigating away.
 */
function device(): 'desktop' | 'phone' | 'tablet' {
  if (!matchMedia('(pointer: coarse)').matches) return 'desktop';
  const short = Math.min(screen.width, screen.height);
  return short < 600 ? 'phone' : 'tablet';
}

/**
 * A tag on the shared link wins: /?ref=resume, or ?utm_source=linkedin. Apps (WhatsApp, email,
 * the LinkedIn app) and PDFs don't tell the browser where a click came from, so a tag is the
 * only way to know. Only the tag word is kept, then it is removed from the address bar so it
 * isn't copied along when the visitor shares the page.
 */
function linkTag() {
  const url = new URL(location.href);
  const raw = url.searchParams.get('ref') ?? url.searchParams.get('utm_source');
  if (raw === null) return null;
  url.searchParams.delete('ref');
  url.searchParams.delete('utm_source');
  history.replaceState(history.state, '', url.pathname + url.search + url.hash);
  const tag = raw
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9._-]+/g, '-')
    .slice(0, 40);
  return tag || null;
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
      referrer: first.current ? (linkTag() ?? externalReferrer()) : null,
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
