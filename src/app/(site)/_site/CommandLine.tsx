'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';
import { SECTION_KEY, scrollToEdge, scrollToId } from './SmoothScroll';

type Command = { name: string; section?: string; href?: string; edge?: 'top' | 'end'; theme?: true };

const COMMANDS: Command[] = [
  { name: 'description', section: 'description' },
  { name: 'history', section: 'history' },
  { name: 'education', section: 'education' },
  { name: 'examples', section: 'examples' },
  { name: 'projects', href: '/projects' },
  { name: 'contact', section: 'know-more' },
  { name: 'theme', theme: true },
  { name: 'top', edge: 'top' },
  { name: 'end', edge: 'end' },
];
const NOTE_MS = 4000; // how long an answer stays in the bar

/** The homepage hides sections with nothing in them; on other pages every section is a link home. */
const available = (home: boolean) =>
  COMMANDS.filter((c) => !home || !c.section || document.getElementById(c.section));

/**
 * The status bar's mode label, and vim's command line behind it. `:` (or a click on the label) turns
 * NORMAL into COMMAND: type a name, or pick one from the list above the bar, to jump there.
 * Tab and the arrows walk the list, Enter runs, Escape leaves. On touch screens the list alone opens,
 * with no keyboard. Without JS the label is just a label.
 */
export function CommandLine() {
  const router = useRouter();
  const home = usePathname() === '/';
  const [open, setOpen] = useState(false);
  const [touch, setTouch] = useState(false);
  const [text, setText] = useState('');
  const [picked, setPicked] = useState(-1);
  const [names, setNames] = useState<Command[]>([]);
  const [note, setNote] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const input = useRef<HTMLInputElement>(null);
  const before = useRef<HTMLElement | null>(null); // what had the focus, to hand it back
  const shown = names.filter((c) => c.name.startsWith(text.trim().toLowerCase()));

  const start = useCallback(() => {
    before.current = document.activeElement as HTMLElement | null;
    setNames(available(home));
    setTouch(matchMedia('(hover: none)').matches);
    setText('');
    setPicked(-1);
    setNote('');
    setOpen(true);
  }, [home]);

  const leave = (giveBack = true) => {
    setOpen(false);
    if (giveBack) before.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (open) {
      input.current?.focus({ preventScroll: true });
      const away = (e: PointerEvent) => {
        if (!box.current?.contains(e.target as Node)) setOpen(false);
      };
      const esc = (e: KeyboardEvent) => e.key === 'Escape' && setOpen(false);
      document.addEventListener('pointerdown', away);
      document.addEventListener('keydown', esc);
      return () => {
        document.removeEventListener('pointerdown', away);
        document.removeEventListener('keydown', esc);
      };
    }
    const key = (e: KeyboardEvent) => {
      if (e.key !== ':' || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
      if ((e.target as Element | null)?.closest?.('input, textarea, select, [contenteditable]')) return;
      if (document.querySelector('#df-boot:not([hidden])')) return; // still loading
      e.preventDefault();
      start();
    };
    document.addEventListener('keydown', key);
    return () => document.removeEventListener('keydown', key);
  }, [open, start]);

  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(''), NOTE_MS);
    return () => clearTimeout(t);
  }, [note]);

  const run = (c: Command) => {
    leave(Boolean(c.theme));
    if (c.theme) document.querySelector<HTMLElement>('.theme-sw')?.click();
    else if (c.edge) scrollToEdge(c.edge);
    else if (c.href) router.push(c.href);
    else if (c.section && home) {
      scrollToId(c.section);
      // reading and Tab carry on from the section, not from the bar
      const h = document.getElementById(c.section);
      h?.setAttribute('tabindex', '-1');
      h?.focus({ preventScroll: true });
    } else if (c.section) {
      try {
        sessionStorage.setItem(SECTION_KEY, c.section);
      } catch {}
      router.push('/', { scroll: false });
    }
  };

  const enter = () => {
    const word = text.trim().toLowerCase();
    if (picked >= 0 && shown[picked]) return run(shown[picked]);
    if (!word) return leave();
    if (/^(q|wq|x|quit)!?$/.test(word)) {
      setNote('to quit, close the tab');
      return leave();
    }
    const hit = names.find((c) => c.name === word) ?? shown[0];
    if (hit) return run(hit);
    setNote(`not a command: ${word}`);
    leave();
  };

  const onKey = (e: React.KeyboardEvent) => {
    const step = e.key === 'ArrowDown' || e.key === 'ArrowRight' || (e.key === 'Tab' && !e.shiftKey) ? 1
      : e.key === 'ArrowUp' || e.key === 'ArrowLeft' || e.key === 'Tab' ? -1 : 0;
    // left and right still move through typed text
    if (step && !(text && e.key.length > 7 && /Left|Right/.test(e.key))) {
      e.preventDefault();
      if (shown.length) setPicked((p) => (p < 0 && step < 0 ? shown.length - 1 : (p + step + shown.length) % shown.length));
    } else if (e.key === 'Enter') {
      e.preventDefault();
      enter();
    } else if (e.key === 'Escape' || (e.key === 'Backspace' && !text)) {
      e.preventDefault();
      e.stopPropagation();
      leave();
    }
  };

  return (
    <div className={open ? 'cmdline open' : 'cmdline'} ref={box}>
      <button
        type="button"
        className="mode"
        aria-expanded={open}
        aria-label={open ? 'COMMAND mode, close the command line' : 'NORMAL mode, open the command line'}
        onClick={() => (open ? leave() : start())}
      >
        {open ? 'COMMAND' : 'NORMAL'}
        {open ? null : <span aria-hidden="true"> :</span>}
      </button>
      {open ? (
        <>
          {touch ? (
            <span className="cmd-in">:</span>
          ) : (
            <label className="cmd-in">
              :
              <input
                ref={input}
                value={text}
                onChange={(e) => {
                  setText(e.target.value);
                  setPicked(-1);
                }}
                onKeyDown={onKey}
                role="combobox"
                aria-label="Command"
                aria-expanded="true"
                aria-controls="df-cmds"
                aria-activedescendant={picked >= 0 ? `df-cmd-${shown[picked]?.name}` : undefined}
                autoComplete="off"
                autoCapitalize="none"
                spellCheck={false}
                maxLength={24}
              />
            </label>
          )}
          <div className="cmd-list" id="df-cmds" role="listbox" aria-label="Commands" onPointerDown={(e) => e.preventDefault()}>
            {shown.map((c, i) => (
              <button
                key={c.name}
                id={`df-cmd-${c.name}`}
                type="button"
                role="option"
                aria-selected={i === picked}
                tabIndex={touch ? 0 : -1}
                onClick={() => run(c)}
              >
                {c.name}
              </button>
            ))}
            {shown.length ? null : <span className="cmd-none">no such command</span>}
          </div>
        </>
      ) : null}
      <span className="cmd-note" role="status">
        {open ? '' : note}
      </span>
    </div>
  );
}
