import Link from 'next/link';
import type { SiteSettings } from '@/lib/data';
import { isoDay } from './format';

/** The man-page header: section name, the brand mark (home link), the manual name. */
export function ManHead({ section, right }: { section: string; right: string }) {
  return (
    <header className="manhead glass">
      <span>{section}</span>
      <Link href="/" aria-label="Devfolio home">&lt;Devfolio /&gt;</Link>
      <span>{right}</span>
    </header>
  );
}

export function ManFoot({ settings, page }: { settings: SiteSettings; page: string }) {
  const day = isoDay(settings.updatedAt);
  return (
    <footer className="manfoot">
      <span>
        {settings.brand} {day.slice(0, 4)}
      </span>
      <span>updated {day}</span>
      <span>{page}</span>
    </footer>
  );
}

/**
 * The vim-like status line. Live "now playing" is built in Phase 8 (Spotify).
 * Until then it says plainly that it isn't connected: no sample or fake track.
 */
export function StatusBar({ settings }: { settings: SiteSettings }) {
  return (
    <div className="status glass">
      <span className="mode">NORMAL</span>
      <span className="grow">{settings.showNowPlaying ? 'now playing: spotify not connected yet' : ''}</span>
      {settings.location ? <span className="loc">{settings.location}</span> : null}
    </div>
  );
}
