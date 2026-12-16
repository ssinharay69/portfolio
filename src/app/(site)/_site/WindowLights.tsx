'use client';

import { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { CharField } from './CharField';
import { pauseScroll } from './SmoothScroll';

type State = 'open' | 'min' | 'closed';

/**
 * macOS-style window buttons in the man-page header.
 *
 * - green: real browser fullscreen (Fullscreen API). Greyed out where the browser doesn't allow it (iPhone).
 * - yellow: the page shrinks into the dock of a small desktop (the hero's live dot field, menu bar with the time);
 *   clicking its icon in the dock restores it.
 * - red: tries to close the tab. Browsers only let a page close a tab that a script opened, so
 *   otherwise the page fades out to a "session closed" screen with a reopen button.
 *
 * Reduced motion skips the animations. Without JS the dots are plain decoration. Hidden on touch screens (site.css).
 */
export function WindowLights() {
  const [ready, setReady] = useState(false);
  const [state, setState] = useState<State>('open');
  const [full, setFull] = useState(false);
  const [canFull, setCanFull] = useState(false);
  const restoreRef = useRef<HTMLButtonElement>(null);
  const [rootClass, setRootClass] = useState('df');

  useEffect(() => {
    /* eslint-disable react-hooks/set-state-in-effect -- browser-only facts, known after hydration */
    setReady(true);
    setCanFull(Boolean(document.fullscreenEnabled));
    setFull(Boolean(document.fullscreenElement));
    /* eslint-enable react-hooks/set-state-in-effect */
    const onFs = () => setFull(Boolean(document.fullscreenElement));
    document.addEventListener('fullscreenchange', onFs);
    return () => document.removeEventListener('fullscreenchange', onFs);
  }, []);

  const root = () => document.querySelector<HTMLElement>('.df:not(.win-ui)');
  const reduce = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /** Animate the page away, then hide it. `min` shrinks it into the bottom of the screen; `closed` fades it. */
  const hide = (next: Exclude<State, 'open'>) => {
    const page = root();
    if (!page) return;
    setRootClass(
      [...page.classList].filter((c) => c !== 'has-caret' && !c.startsWith('win-')).join(' ')
    );
    pauseScroll(true);
    const done = () => {
      page.classList.add('win-hidden');
      document.documentElement.classList.add('win-away');
      setState(next);
    };
    if (reduce()) return done();
    // shrink toward the bottom centre of what is on screen, not of the whole (long) page
    page.style.transformOrigin = `50% ${scrollY + innerHeight}px`;
    page.classList.add('win-anim', next === 'min' ? 'win-to-min' : 'win-to-close');
    setTimeout(done, 450); // matches the CSS transition
  };

  const show = () => {
    const page = root();
    setState('open');
    document.documentElement.classList.remove('win-away');
    if (!page) return;
    page.classList.remove('win-hidden');
    pauseScroll(false);
    if (reduce()) {
      page.classList.remove('win-anim', 'win-to-min', 'win-to-close');
      return;
    }
    // next frame: drop the "away" pose so the page grows back in
    requestAnimationFrame(() =>
      requestAnimationFrame(() => page.classList.remove('win-to-min', 'win-to-close'))
    );
    setTimeout(() => page.classList.remove('win-anim'), 500);
  };

  const close = () => {
    window.close(); // only works when a script opened this tab
    setTimeout(() => !window.closed && hide('closed'), 80);
  };

  const toggleFull = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await document.documentElement.requestFullscreen({ navigationUI: 'hide' });
    } catch {
      /* the browser refused (iframe, permissions): nothing to undo */
    }
  };

  useEffect(() => {
    if (state !== 'open') restoreRef.current?.focus();
  }, [state]);

  if (!ready) {
    return (
      <span className="lights" aria-hidden="true">
        <i className="l-close" />
        <i className="l-min" />
        <i className="l-max" />
      </span>
    );
  }

  return (
    <>
      <span className="lights" role="group" aria-label="Window">
        <button type="button" className="l-close" aria-label="Close" onClick={close} />
        <button type="button" className="l-min" aria-label="Minimise" onClick={() => hide('min')} />
        <button
          type="button"
          className="l-max"
          aria-label={full ? 'Exit full screen' : 'Full screen'}
          aria-pressed={full}
          disabled={!canFull}
          onClick={toggleFull}
        />
      </span>
      {state !== 'open'
        ? createPortal(
            <div className={`${rootClass} win-ui`}>
              {state === 'min' ? (
                <div className="win-desk" role="dialog" aria-label="Desktop">
                  <CharField />
                  <div className="desk-bar">
                    <b>Devfolio</b>
                    <DeskClock />
                  </div>
                  <div className="desk-dock">
                    <button
                      ref={restoreRef}
                      type="button"
                      className="dock-app"
                      onClick={show}
                      aria-label="Restore Devfolio"
                    >
                      <span className="dock-icon" aria-hidden="true">
                        &lt;/&gt;
                      </span>
                      <span className="dock-tip" aria-hidden="true">
                        Devfolio
                      </span>
                      <i className="dock-dot" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              ) : (
                <div className="win-closed" role="dialog" aria-label="Session closed">
                  <p>
                    <span className="ps1">visitor@devfolio:~$</span> exit
                  </p>
                  <p className="dim">logout</p>
                  <p className="dim">[Process completed]</p>
                  <button ref={restoreRef} type="button" onClick={show}>
                    reopen devfolio
                  </button>
                </div>
              )}
            </div>,
            document.body
          )
        : null}
    </>
  );
}

/** The desktop's menu-bar clock: the visitor's own day and time, updated every few seconds. */
function DeskClock() {
  const fmt = () =>
    new Date().toLocaleString(undefined, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      hour: 'numeric',
      minute: '2-digit',
    });
  const [now, setNow] = useState(fmt);
  useEffect(() => {
    const t = setInterval(() => setNow(fmt()), 5000);
    return () => clearInterval(t);
  }, []);
  return <span>{now}</span>;
}
