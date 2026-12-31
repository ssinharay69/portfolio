import Link from 'next/link';
import type { SiteSettings } from '@/lib/data';
import { CommandLine } from './CommandLine';
import { mailto } from './format';
import { LocalTime } from './LocalTime';
import { NowPlaying } from './NowPlaying';
import { ScrollPos } from './ScrollPos';
import { SignOffTyped } from './SignOffTyped';
import { ThemeToggle } from '@/lib/theme/ThemeToggle';

/** The man-page header: macOS-style window dots (decoration only), the brand mark (home link), the section name. */
export function ManHead({ section }: { section: string }) {
  return (
    <header className="manhead glass">
      <span>
        <span className="lights" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
      </span>
      <Link href="/" aria-label="Devfolio home">
        &lt;Devfolio /&gt;
      </Link>
      <span className="mh-r">{section}</span>
    </header>
  );
}

/**
 * The sign-off at the end of each page: a big `$ mail <name>` that opens email, the hire and
 * freelance links, the social links, the resume (when one is uploaded) and the owner's local time.
 * Everything comes from Settings in the admin.
 */
export function SignOff({ settings }: { settings: SiteSettings }) {
  const first = settings.name.split(' ')[0] ?? '';
  const city = settings.place?.city ?? '';
  return (
    <footer className="signoff">
      {settings.footerLine ? (
        <p className="lbl">
          <SignOffTyped text={`// ${settings.footerLine}`} />
        </p>
      ) : null}
      <a className="big" href={mailto(settings.email)} aria-label={`$ mail ${first.toLowerCase()}, opens your email app`}>
        <span className="ps1">$</span> <SignOffTyped kind="cmd" text={`mail ${first.toLowerCase()}`} />
        <i className="cur" aria-hidden="true" />
      </a>
      <div className="row">
        <span className="links">
          <a href={mailto(settings.email, settings.hireSubject)}>--hire</a>
          <a href={mailto(settings.email, settings.freelanceSubject)}>--freelance</a>
        </span>
        <span className="links">
          {settings.socials.map((l) => (
            <a key={l.url} href={l.url} target="_blank" rel="noopener noreferrer">
              {l.label}
            </a>
          ))}
          {settings.hasResume ? <a href="/resume.pdf">Resume</a> : null}
        </span>
        {settings.timeZone ? <LocalTime city={city} timeZone={settings.timeZone} /> : null}
      </div>
    </footer>
  );
}

/** The vim-like status line: the mode and command line, the live Spotify line (when switched on in Settings) and the scroll position. */
export function StatusBar({ settings }: { settings: SiteSettings }) {
  return (
    <div className="status glass" role="region" aria-label="Status bar">
      <CommandLine />
      <span className="grow">{settings.showNowPlaying ? <NowPlaying /> : null}</span>
      {settings.location ? <span className="loc">{settings.location}</span> : null}
      <ScrollPos />
      <span className="theme-slot">
        <ThemeToggle variant="site" />
      </span>
    </div>
  );
}
