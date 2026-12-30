'use client';
import { useEffect, useState } from 'react';
import { Moon, Sun } from 'lucide-react';
import { THEME_KEY } from './script';
import { sweepTheme } from './sweep';

type Theme = 'light' | 'dark';

const current = (): Theme =>
  document.documentElement.dataset.theme === 'light' ? 'light' : 'dark';

function apply(t: Theme, save: boolean) {
  document.documentElement.dataset.theme = t;
  try {
    if (save) localStorage.setItem(THEME_KEY, t);
  } catch {
    // private mode: the switch still works for this page view
  }
}

/**
 * Switches between the dark and light themes and remembers the choice.
 * Until a visitor picks one, the theme follows their device setting, live.
 * - "site": `theme: dark` in the status bar, in the site's terminal style. A ring of characters
 *   grows out of it and leaves the new theme behind (sweep.ts).
 * - "admin": a sun / moon icon button.
 */
export function ThemeToggle({ variant }: { variant: 'site' | 'admin' }) {
  const [theme, setTheme] = useState<Theme | null>(null); // unknown on the server

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- read the theme the head script picked
    setTheme(current());
    const sync = () => setTheme(current());
    const seen = new MutationObserver(sync);
    seen.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] });
    // follow the device setting until the visitor chooses
    const mq = matchMedia('(prefers-color-scheme: light)');
    const follow = () => {
      let saved: string | null = null;
      try {
        saved = localStorage.getItem(THEME_KEY);
      } catch {}
      if (saved !== 'light' && saved !== 'dark') apply(mq.matches ? 'light' : 'dark', false);
    };
    mq.addEventListener('change', follow);
    return () => {
      seen.disconnect();
      mq.removeEventListener('change', follow);
    };
  }, []);

  const next: Theme = theme === 'light' ? 'dark' : 'light';
  const toggle = (e: React.MouseEvent<HTMLElement>) =>
    variant === 'site' ? sweepTheme(() => apply(next, true), e.currentTarget) : apply(next, true);
  const label = `Switch to ${next} theme`;

  if (variant === 'admin') {
    return (
      <button className="ico" type="button" onClick={toggle} aria-label={label} title={label}>
        {theme === 'light' ? <Moon className="lucide" aria-hidden="true" /> : <Sun className="lucide" aria-hidden="true" />}
      </button>
    );
  }
  return (
    // the spoken name starts with the visible text, so voice control ("click theme") works
    <button className="theme-sw" type="button" onClick={toggle} aria-label={`theme: ${theme ?? 'loading'}, ${label.toLowerCase()}`}>
      theme: <b>{theme ?? '…'}</b>
    </button>
  );
}
