'use client';
import { useEffect, useRef, useState } from 'react';
import type { SkillGroup, SocialLink, TerminalCommand } from '@/lib/data/types';
import { bareUrl, mailto } from './format';
import { drawerTiming, onEnter, willPlay } from './motion';
import { tokenizeStored } from './text';

type Props = {
  email: string;
  socials: SocialLink[];
  commands: TerminalCommand[];
  skills: SkillGroup[];
  hasResume: boolean;
};

const PS1 = 'visitor@devfolio:~$';

/** On scroll it opens once some of its space is above this share of the screen, so the drop is seen, not missed. */
const OPEN_AT = 0.65;
/** That first opening: how long it rests minimised, so it is seen shut, and how long it takes to drop. */
const REST_MS = 350;
const DROP_MS = 1300;

/** Whether the visitor minimised it, kept while they move around the site. A new visit starts with the scroll-in opening. */
let minimised = false;

/**
 * KNOW MORE: a simulated terminal with a fixed command set (no real shell).
 * Commands and their text come from the database (admin → Terminal).
 * Built-in commands (help, email, resume, skills, message, clear) run code here;
 * every other command prints its stored output, where [text](url) becomes a link
 * and `code` is highlighted. Visitor input is only ever written as text, never as HTML.
 *
 * Without JS, a plain list of contact links is shown instead (rendered on the server).
 */
export function Terminal({ email, socials, commands, skills, hasResume }: Props) {
  const [ready, setReady] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  // eslint-disable-next-line react-hooks/set-state-in-effect -- swap the no-JS list for the terminal once hydrated
  useEffect(() => setReady(true), []);

  useEffect(() => {
    const box = boxRef.current;
    if (!ready || !box) return;
    const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
    const out = box.querySelector<HTMLDivElement>('.shell-out')!;
    const form = box.querySelector<HTMLFormElement>('.shell-in')!;
    const input = box.querySelector<HTMLInputElement>('input')!;
    const ps1 = box.querySelector<HTMLLabelElement>('.shell-in .ps1')!;
    const body = box.querySelector<HTMLDivElement>('.shell-body')!;
    const minBtn = box.querySelector<HTMLButtonElement>('.shell-min')!;
    const tcaret = box.querySelector<HTMLSpanElement>('.tcaret')!;
    const ac = new AbortController();
    const on = { signal: ac.signal };

    // ---------- output helpers ----------
    type Part = string | Node;
    const line = (parts: Part | Part[], cls?: string) => {
      const p = document.createElement('p');
      if (cls) p.className = cls;
      ([] as Part[]).concat(parts).forEach((x) => p.append(x));
      out.append(p);
      out.scrollTop = out.scrollHeight;
      return p;
    };
    const span = (text: string, cls: string) => {
      const e = document.createElement('span');
      e.className = cls;
      e.textContent = text;
      return e;
    };
    const link = (text: string, href: string) => {
      const a = document.createElement('a');
      a.textContent = text;
      a.href = href;
      if (href.startsWith('http')) {
        a.target = '_blank';
        a.rel = 'noreferrer';
      }
      return a;
    };
    const echo = (cmd: string) => line([span(`${PS1} `, 'ps1'), span(cmd, 'in')]);
    /** Stored output: [text](url) → link, `x` → highlighted, everything else plain text. */
    const printStored = (text: string) => {
      text.split('\n').forEach((row) => {
        const parts: Part[] = tokenizeStored(row).map((t) => {
          if (t.type === 'link') return link(t.text, t.href);
          if (t.type === 'text') return t.text;
          const c = document.createElement('code');
          c.textContent = t.text;
          return c;
        });
        line(parts.length ? parts : '');
      });
    };

    // ---------- message: a short guided prompt, then POST /api/messages ----------
    const STEPS = [
      { key: 'name', ask: 'name:', check: (v: string) => (v.trim() ? '' : 'name: add your name') },
      {
        key: 'email',
        ask: 'email:',
        check: (v: string) =>
          /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim())
            ? ''
            : 'email: use an address like name@domain.com',
      },
      {
        key: 'about',
        ask: 'about (hire / freelance / hello):',
        check: (v: string) =>
          ['hire', 'freelance', 'hello'].includes(v.trim().toLowerCase())
            ? ''
            : 'about: type hire, freelance or hello',
      },
      {
        key: 'subject',
        ask: 'subject (optional, enter to skip):',
        check: (v: string) => (v.trim().length <= 100 ? '' : 'subject: keep it under 100 characters'),
      },
      {
        key: 'message',
        ask: 'message:',
        check: (v: string) => (v.trim().length >= 10 ? '' : 'message: write at least a sentence'),
      },
      {
        key: 'confirm',
        ask: 'send it? (y/n)',
        check: (v: string) => (/^(y|n|yes|no)$/i.test(v.trim()) ? '' : 'type y or n'),
      },
    ];
    let flow: { step: number; data: Record<string, string> } | null = null;
    const askStep = () => (ps1.textContent = STEPS[flow!.step].ask);
    const endFlow = () => {
      flow = null;
      ps1.textContent = PS1;
    };
    const honeypot = box.querySelector<HTMLInputElement>('input[name="website"]')!;
    let sending = false;
    const send = async (d: Record<string, string>) => {
      sending = true;
      const status = line(span('sending…', 'dim'));
      try {
        const res = await fetch('/api/messages', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            name: d.name,
            email: d.email,
            about: d.about.toLowerCase(),
            subject: d.subject ?? '',
            text: d.message,
            website: honeypot.value,
          }),
        });
        const body = (await res.json().catch(() => ({}))) as { error?: string };
        status.remove();
        if (res.ok) line([span('sent. ', 'ok'), `thanks, ${d.name}. i'll reply to ${d.email}.`]);
        else
          line([
            span(`${(body.error ?? 'could not send.').toLowerCase()} `, 'err'),
            span('you can email me: ', 'dim'),
            link(email, mailto(email)),
          ]);
      } catch {
        status.remove();
        line([
          span('could not reach the server. ', 'err'),
          span('you can email me: ', 'dim'),
          link(email, mailto(email)),
        ]);
      } finally {
        sending = false;
      }
    };
    const stepInput = (value: string) => {
      const step = STEPS[flow!.step];
      line([span(`${step.ask} `, 'ps1'), span(value, 'in')]);
      const problem = step.check(value);
      if (problem) return void line(span(problem, 'err'));
      flow!.data[step.key] = value.trim();
      flow!.step += 1;
      if (flow!.step < STEPS.length) return void askStep();
      const data = flow!.data;
      endFlow();
      if (/^n/i.test(data.confirm)) line(span('not sent. nothing was saved.', 'dim'));
      else void send(data);
    };

    // ---------- commands ----------
    const visible = commands.filter((c) => !c.hidden);
    const BUILTIN: Record<string, () => void | Promise<void>> = {
      help() {
        visible.forEach((c) => line([span(c.name, 'k'), span(c.help, 'dim')]));
        line(span('tab completes, ↑ ↓ recall history, ctrl+l clears', 'dim'));
      },
      async email() {
        try {
          await navigator.clipboard.writeText(email);
          line([span('copied ', 'ok'), email]);
        } catch {
          line([
            span('could not reach the clipboard. here it is: ', 'dim'),
            link(email, mailto(email)),
          ]);
        }
      },
      resume() {
        if (hasResume) line(['opening ', link('resume.pdf', '/resume.pdf')]);
        else line(span('the resume is not uploaded yet. run `contact` instead.', 'dim'));
      },
      skills() {
        if (skills.length === 0) return void line(span('no skills added yet.', 'dim'));
        const w = Math.max(...skills.map((g) => g.group.length)) + 2;
        skills.forEach((g) => {
          const label = span(g.group, 'k');
          label.style.minWidth = `${w}ch`;
          line([label, span(g.items.join(', '), 'skill-items')], 'skill-row');
        });
      },
      message() {
        flow = { step: 0, data: {} };
        line(span('writing a message. ctrl+c cancels.', 'dim'));
        askStep();
      },
      clear() {
        out.replaceChildren();
      },
    };
    const ALIASES: Record<string, string> = { ls: 'skills' };
    const byName = new Map(commands.map((c) => [c.name.toLowerCase(), c]));

    const history: string[] = [];
    let hIndex = 0;
    const run = async (raw: string) => {
      const value = raw.replace(/\s+$/, '');
      if (flow) return stepInput(value);
      if (sending) return void line(span('still sending the message…', 'dim'));
      echo(value);
      if (!value.trim()) return;
      history.push(value);
      hIndex = history.length;
      const [name, ...args] = value.trim().split(/\s+/);
      const key = ALIASES[name.toLowerCase()] ?? name.toLowerCase();
      const cmd = byName.get(key);
      if (key === 'sudo' && cmd && args.join(' ') !== 'hire-me') {
        return void line(
          span(
            'visitor is not in the sudoers file. this incident will be reported (to no one).',
            'dim'
          )
        );
      }
      if (cmd?.builtIn && BUILTIN[key]) return void (await BUILTIN[key]());
      if (cmd) return printStored(cmd.output);
      if (BUILTIN[key]) return void (await BUILTIN[key]());
      line(span(`zsh: command not found: ${name}. try help`, 'err'));
    };

    form.addEventListener(
      'submit',
      (e) => {
        e.preventDefault();
        const v = input.value;
        input.value = '';
        input.dispatchEvent(new Event('input'));
        run(v);
      },
      on
    );

    input.addEventListener(
      'keydown',
      (e) => {
        if (e.key === 'Tab' && !flow && input.value) {
          e.preventDefault();
          const names = visible
            .map((c) => c.name)
            .filter((n) => n.startsWith(input.value.toLowerCase()));
          if (names.length === 1) input.value = names[0];
          else if (names.length > 1) {
            echo(input.value);
            line(span(names.join('   '), 'dim'));
          }
        } else if (e.key === 'ArrowUp' && !flow && history.length) {
          e.preventDefault();
          hIndex = Math.max(0, hIndex - 1);
          input.value = history[hIndex];
        } else if (e.key === 'ArrowDown' && !flow && history.length) {
          e.preventDefault();
          hIndex = Math.min(history.length, hIndex + 1);
          input.value = history[hIndex] ?? '';
        } else if (e.key.toLowerCase() === 'l' && e.ctrlKey) {
          e.preventDefault();
          out.replaceChildren();
        } else if (e.key.toLowerCase() === 'c' && e.ctrlKey && !getSelection()?.toString()) {
          e.preventDefault();
          line([
            span(`${flow ? STEPS[flow.step].ask : PS1} `, 'ps1'),
            span(`${input.value}^C`, 'in'),
          ]);
          input.value = '';
          if (flow) {
            line(span('cancelled.', 'dim'));
            endFlow();
          }
        }
      },
      on
    );

    // ---------- block caret: monospace, so x = cursor index × char width − scroll ----------
    const measure = document.createElement('canvas').getContext('2d')!;
    let charW = 10;
    let typingTimer: ReturnType<typeof setTimeout> | undefined;
    const setCharW = () => {
      const cs = getComputedStyle(input);
      measure.font = `${cs.fontWeight} ${cs.fontSize} ${cs.fontFamily}`;
      charW = measure.measureText('M').width;
      tcaret.style.width = `${charW}px`;
    };
    const placeCaret = () => {
      const i = input.selectionStart ?? input.value.length;
      tcaret.style.transform = `translateX(${Math.max(0, i * charW - input.scrollLeft)}px)`;
    };
    (['input', 'keyup', 'click', 'select', 'focus'] as const).forEach((ev) =>
      input.addEventListener(ev, () => requestAnimationFrame(placeCaret), on)
    );
    input.addEventListener(
      'input',
      () => {
        tcaret.classList.add('typing');
        clearTimeout(typingTimer);
        typingTimer = setTimeout(() => tcaret.classList.remove('typing'), 600);
      },
      on
    );
    document.fonts.ready.then(() => {
      setCharW();
      placeCaret();
    });
    setCharW();
    placeCaret();

    // ---------- minimise / restore: the body slides open and closed ----------
    const shut = () => {
      box.classList.add('min');
      body.hidden = true;
      minBtn.setAttribute('aria-expanded', 'false');
      minBtn.setAttribute('aria-label', 'Restore terminal');
    };
    let slides: Animation[] = [];
    let held = 0; // space kept under the minimised window until it first opens, so the page never moves
    const hold = (px: number) => {
      held = px;
      box.style.marginBottom = px ? `${px}px` : '';
    };
    /** The window's text sharpens line by line behind the opening edge (`ty-ink` in site.css). */
    const ink = (on: boolean, ms = 0) => {
      const lines = [...body.querySelectorAll<HTMLElement>('.shell-out p, .shell-in .ps1, .chips button')];
      const top = body.getBoundingClientRect().top;
      const h = body.offsetHeight || 1;
      lines.forEach((l) => {
        l.classList.toggle('ty-ch', on);
        const at = (l.getBoundingClientRect().top - top) / h;
        l.style.animationDelay = on ? `${Math.round(ms * (0.25 + 0.4 * Math.min(1, Math.max(0, at))))}ms` : '';
      });
    };
    const slide = (min: boolean, ms?: number) => {
      const from = body.hidden ? 0 : body.getBoundingClientRect().height;
      slides.forEach((s) => s.cancel());
      slides = [];
      box.classList.toggle('min', min);
      minBtn.setAttribute('aria-expanded', String(!min));
      minBtn.setAttribute('aria-label', min ? 'Restore terminal' : 'Minimise terminal');
      body.hidden = false;
      const full = body.getBoundingClientRect().height;
      const keep = held > 0;
      hold(0);
      if (reduce) {
        body.hidden = min;
        return;
      }
      const to = min ? 0 : full;
      const timing = drawerTiming(full);
      if (ms) timing.duration = ms;
      ink(!min && from === 0, timing.duration);
      body.style.overflow = 'hidden';
      const move = body.animate({ height: [`${from}px`, `${to}px`] }, timing);
      slides = [move];
      if (keep) slides.push(box.animate({ marginBottom: [`${full - from}px`, '0px'] }, timing));
      move.onfinish = () => {
        body.style.overflow = '';
        body.hidden = min;
        setTimeout(() => ink(false), 400); // the last lines are still sharpening
      };
    };
    const setMin = (min: boolean) => {
      minimised = min;
      slide(min);
      if (!min) {
        out.scrollTop = out.scrollHeight;
        input.focus({ preventScroll: true });
      }
    };
    // first scroll to it: the minimised window comes in, then drops open (no focus, so no keyboard on phones)
    let stopEnter = () => {};
    let opener: IntersectionObserver | null = null;
    let enterTimer = 0;
    const arm = () => {
      const open = box.getBoundingClientRect().height;
      shut();
      hold(open - box.getBoundingClientRect().height);
      box.dataset.rv = 'rise';
      stopEnter = onEnter(box, (delay) => {
        enterTimer = window.setTimeout(() => {
          box.dataset.rv = 'in';
          window.setTimeout(() => delete box.dataset.rv, 900);
          opener = new IntersectionObserver(
            (entries) => {
              if (!entries.some((e) => e.isIntersecting)) return;
              opener?.disconnect();
              enterTimer = window.setTimeout(() => held && slide(false, DROP_MS), REST_MS);
            },
            { rootMargin: `0px 0px -${Math.round((1 - OPEN_AT) * 100)}% 0px` }
          );
          opener.observe(box.parentElement!); // its height includes the space held below the window
        }, delay);
      });
    };
    minBtn.addEventListener(
      'click',
      (e) => {
        e.stopPropagation();
        setMin(!box.classList.contains('min'));
      },
      on
    );
    box
      .querySelector('.shell-bar')!
      .addEventListener('click', () => box.classList.contains('min') && setMin(false), on);
    if (minimised) shut();

    // pointing at the terminal with a mouse puts the cursor in the prompt (never while selecting text)
    box.addEventListener(
      'pointerenter',
      (e) => {
        if (
          box.classList.contains('min') ||
          e.pointerType !== 'mouse' ||
          getSelection()?.toString()
        )
          return;
        input.focus({ preventScroll: true });
      },
      on
    );
    box.addEventListener(
      'click',
      (e) => {
        if ((e.target as Element).closest('a, button') || getSelection()?.toString()) return;
        input.focus({ preventScroll: true });
      },
      on
    );

    // clickable commands are typed out quickly, then run (instant with reduced motion)
    let typing = false;
    const typeAndRun = async (cmd: string) => {
      if (typing) return;
      typing = true;
      if (box.classList.contains('min')) setMin(false);
      if (flow) endFlow();
      input.focus({ preventScroll: true });
      if (!reduce) {
        input.value = '';
        for (const ch of cmd) {
          input.value += ch;
          input.dispatchEvent(new Event('input'));
          await new Promise((r) => setTimeout(r, 35));
        }
      }
      input.value = '';
      input.dispatchEvent(new Event('input'));
      typing = false;
      await run(cmd);
    };
    box
      .querySelectorAll<HTMLButtonElement>('.chips button')
      .forEach((b) => b.addEventListener('click', () => typeAndRun(b.dataset.cmd!), on));
    window.addEventListener('df:run', (e) => typeAndRun((e as CustomEvent<string>).detail), on);

    const today = new Date().toLocaleDateString('en-GB', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
    out.replaceChildren();
    line(span(`Last login: ${today} on devfolio`, 'dim'));
    line('type help, or click a command below.');
    line('');
    if (!minimised && willPlay(box)) arm();

    return () => {
      ac.abort();
      stopEnter();
      opener?.disconnect();
      clearTimeout(enterTimer);
      slides.forEach((s) => s.cancel());
      hold(0);
      body.style.overflow = '';
      delete box.dataset.rv;
      box.classList.remove('min');
      body.hidden = false;
      clearTimeout(typingTimer);
    };
  }, [ready, email, commands, skills, hasResume]);

  if (!ready) {
    return (
      <div className="shell-static">
        <div className="ref">
          <span>email</span>
          <a href={mailto(email)}>{email}</a>
        </div>
        {socials.map((s) => (
          <div className="ref" key={s.url}>
            <span>{s.label.toLowerCase()}</span>
            <a href={s.url}>{bareUrl(s.url)}</a>
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="shell glass" ref={boxRef}>
      <div className="shell-bar">
        <span aria-hidden="true">visitor@devfolio: ~</span>
        <span className="bar-r">
          <span aria-hidden="true">zsh</span>
          <button
            type="button"
            className="shell-min"
            aria-expanded="true"
            aria-controls="shell-body"
            aria-label="Minimise terminal"
          />
        </span>
      </div>
      <div className="shell-body" id="shell-body">
        <div className="shell-out" data-lenis-prevent role="log" aria-live="polite" aria-label="Terminal output" />
        <form className="shell-in" autoComplete="off">
          <label className="ps1" htmlFor="shell-input">
            {PS1}
          </label>
          <span className="shell-field">
            <input
              id="shell-input"
              spellCheck={false}
              autoCapitalize="off"
              aria-describedby="shell-help"
            />
            <span className="tcaret" aria-hidden="true" />
          </span>
        </form>
        <div className="chips" aria-label="Run a command">
          {commands
            .filter((c) => c.showButton && !c.hidden)
            .map((c) => (
              <button type="button" key={c.id} data-cmd={c.name}>
                {c.name}
              </button>
            ))}
        </div>
      </div>
      {/* honeypot: hidden from people and screen readers; bots that fill every field give themselves away */}
      <div className="hp" aria-hidden="true">
        <label>
          Website
          <input name="website" tabIndex={-1} autoComplete="off" defaultValue="" />
        </label>
      </div>
      <p id="shell-help" className="sr-only">
        Type a command and press Enter. Type help to list commands. Tab completes, arrow keys recall
        history.
      </p>
    </div>
  );
}
