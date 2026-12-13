'use client';
import { useState } from 'react';

export type Flag = { label: string; href: string; desc: string; cmd?: string };

/** Ask the terminal (KNOW MORE) to run a command. Terminal.tsx listens for this. */
export function runInTerminal(cmd: string) {
  window.dispatchEvent(new CustomEvent('df:run', { detail: cmd }));
}

/**
 * `$ name [--hire] [--freelance] [--say-hi]`. Each flag is a real link, so it works without JS.
 * Hover or focus says what a flag does before you click.
 */
export function HeroFlags({ cmdName, flags, idle }: { cmdName: string; flags: Flag[]; idle: string }) {
  const [desc, setDesc] = useState(idle);
  return (
    <>
      <p className="syn hero-syn">
        <span className="prompt" aria-hidden="true">
          $
        </span>{' '}
        <b>{cmdName}</b>
        {flags.map((f) => (
          <span key={f.label}>
            {' '}
            <span className="opt">
              <span className="br">[</span>
              <a
                className="flag"
                href={f.href}
                onPointerEnter={() => setDesc(`${f.label}  ${f.desc}`)}
                onFocus={() => setDesc(`${f.label}  ${f.desc}`)}
                onPointerLeave={() => setDesc(idle)}
                onBlur={() => setDesc(idle)}
                onClick={
                  f.cmd
                    ? (e) => {
                        e.preventDefault();
                        const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
                        document.getElementById('know-more')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
                        runInTerminal(f.cmd!);
                      }
                    : undefined
                }
              >
                {f.label}
              </a>
              <span className="br">]</span>
            </span>
          </span>
        ))}
      </p>
      <p className="flag-desc" aria-live="polite">
        {desc}
      </p>
    </>
  );
}
