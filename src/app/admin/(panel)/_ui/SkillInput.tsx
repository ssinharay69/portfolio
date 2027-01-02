'use client';
import { useEffect, useId, useRef, useState, type ReactNode } from 'react';
import { Plus, X } from 'lucide-react';
import { addOwnSkill } from '@/lib/admin/actions';
import { SKILL_MAX } from '@/lib/admin/schemas';
import { removeAt } from './useDraft';

type Found = { q: string; items: string[]; ok: boolean };
const NONE: Found = { q: '', items: [], ok: true };
const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase();

/**
 * The skill field used everywhere in the admin: chips picked from one shared search
 * (/admin/api/skills: your own skills first, then Stack Overflow's tags), so a skill is spelled
 * the same on every page. A name the search doesn't know is added on purpose, with "Add … as your
 * own skill", and every skill field finds it from then on.
 * Enter or comma takes the highlighted match. Pasting "React, Node.js" works through the list,
 * stopping at a name that needs a decision. Backspace in the empty box removes the last chip.
 */
export function SkillInput({ label, items, onChange, error, hint, limit, onOwnAdded }: { label: string; items: string[]; onChange: (v: string[]) => void; error?: string; hint?: ReactNode; limit?: number; onOwnAdded?: (skills: string[]) => void }) {
  const id = useId();
  const listId = `${id}-sug`;
  const [text, setText] = useState('');
  const [found, setFound] = useState<Found>(NONE);
  const [active, setActive] = useState(0);
  const [open, setOpen] = useState(false);
  const [note, setNote] = useState('');
  const [adding, setAdding] = useState(false);

  const q = text.split(',')[0].trim().slice(0, SKILL_MAX); // the name being looked up; the rest waits its turn
  const full = limit !== undefined && items.length >= limit;
  const fresh = q !== '' && found.q === q; // the results belong to what is typed now
  const matches = fresh ? found.items.filter((o) => !items.some((i) => same(i, o))) : [];
  const canAdd = fresh && !found.items.some((o) => same(o, q)) && !items.some((i) => same(i, q));
  const count = matches.length + (canAdd ? 1 : 0);
  const listing = open && fresh && count > 0 && !full;

  const take = (name: string) => {
    if (!items.some((i) => same(i, name))) onChange([...items, name]);
    // the rest of a pasted list, minus what is already here; its comma makes the lookup take each match by itself
    const rest = text.split(',').slice(1).map((x) => x.trim()).filter((x) => x && !same(x, name) && !items.some((i) => same(i, x)));
    setText(rest.length ? `${rest.join(', ')},` : '');
    setNote('');
    setActive(0);
  };
  const addOwn = async () => {
    if (adding) return;
    setAdding(true);
    const r = await addOwnSkill(q).catch(() => null);
    setAdding(false);
    if (!r?.ok) return setNote(r?.message ?? 'Could not add it. Check your connection and try again.');
    take(r.name);
    onOwnAdded?.(r.skills);
  };
  const choose = (i: number) => (i < matches.length ? take(matches[i]) : canAdd ? void addOwn() : undefined);

  // what the lookup does when it answers, always with the latest chips and text
  const arrived = useRef<(f: Found) => void>(() => {});
  useEffect(() => {
    arrived.current = (f) => {
      setFound(f);
      setActive(0);
      setOpen(true);
      const exact = [...items, ...f.items].find((o) => same(o, f.q));
      if (exact && text.includes(',') && !full) take(exact); // typed with a comma, or pasted as a list
    };
  });

  // look up shortly after the typing stops; a newer keystroke cancels the older request
  useEffect(() => {
    if (!q) return;
    const ac = new AbortController();
    const t = setTimeout(async () => {
      let f: Found = { q, items: [], ok: false };
      try {
        const res = await fetch(`/admin/api/skills?q=${encodeURIComponent(q)}`, { signal: ac.signal });
        const body = (await res.json()) as { ok: boolean; items: string[] };
        if (res.ok) f = { q, ...body };
      } catch {
        // offline or cancelled: `ok: false` says so under the field
      }
      if (!ac.signal.aborted) arrived.current(f);
    }, 200);
    return () => {
      clearTimeout(t);
      ac.abort();
    };
  }, [q]);

  // keep the whole list clear of the bottom of the window and the Save bar
  useEffect(() => {
    if (listing) document.getElementById(listId)?.scrollIntoView({ block: 'nearest' });
  }, [listing, count, listId]);
  useEffect(() => {
    if (listing) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listing, listId]);

  return (
    <div className="f span2 chip-wrap">
      <label htmlFor={id}>{label}</label>
      <div className="chip-box">
        <div className={`chips${error ? ' bad' : ''}`} onClick={(e) => (e.currentTarget.querySelector('input') as HTMLInputElement | null)?.focus()}>
          {items.map((v, i) => (
            <span className="chip" key={`${v}-${i}`}>
              {v}
              <button type="button" aria-label={`Remove ${v}`} onClick={() => onChange(removeAt(items, i))}>
                <X className="lucide" aria-hidden="true" />
              </button>
            </span>
          ))}
          <input
            id={id}
            className="chip-in"
            value={text}
            readOnly={full}
            placeholder={items.length ? '' : 'Search a skill'}
            role="combobox"
            aria-autocomplete="list"
            aria-expanded={listing}
            aria-controls={listId}
            aria-activedescendant={listing ? `${listId}-${active}` : undefined}
            aria-invalid={error ? true : undefined}
            aria-describedby={`${id}-note`}
            autoComplete="off"
            onChange={(e) => {
              const v = e.target.value.replace(/^[\s,]+/, '');
              setNote('');
              // a comma right after a looked-up name takes it, like Enter
              if (v === `${text},` && listing && active < matches.length) return take(matches[active]);
              setText(v);
            }}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault();
                if (listing) choose(active);
                else if (fresh) setOpen(true);
              } else if (e.key === 'ArrowDown' && listing) {
                e.preventDefault();
                setActive((a) => (a + 1) % count);
              } else if (e.key === 'ArrowUp' && listing) {
                e.preventDefault();
                setActive((a) => (a <= 0 ? count - 1 : a - 1));
              } else if (e.key === 'Escape' && open) {
                e.preventDefault();
                setOpen(false);
              } else if (e.key === 'Backspace' && !text && items.length) {
                onChange(items.slice(0, -1));
              }
            }}
            onFocus={() => setOpen(true)}
            onBlur={() => {
              setOpen(false);
              if (q) setNote(`“${q}” isn't added yet. Pick it from the list, or clear it.`);
            }}
          />
        </div>
        {listing ? (
          <ul className="chip-sug" id={listId} role="listbox" aria-label={`${label} suggestions`}>
            {matches.map((o, i) => (
              // mouse down (not click) so the input keeps focus
              <li key={o} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : undefined} onMouseDown={(e) => { e.preventDefault(); choose(i); }} onMouseEnter={() => setActive(i)}>
                {o}
              </li>
            ))}
            {canAdd ? (
              <li id={`${listId}-${matches.length}`} role="option" aria-selected={active === matches.length} className={`new${active === matches.length ? ' on' : ''}`} onMouseDown={(e) => { e.preventDefault(); choose(matches.length); }} onMouseEnter={() => setActive(matches.length)}>
                <Plus className="lucide" aria-hidden="true" />
                {adding ? 'Adding…' : `Add “${q}” as your own skill`}
              </li>
            ) : null}
          </ul>
        ) : null}
      </div>
      <span id={`${id}-note`} className={error || note ? 'f-err' : 'hint'} aria-live="polite">
        {error || note || (fresh && !found.ok ? 'Online suggestions are unavailable right now. Your own skills still work.' : full ? `${limit} at most. Remove one to change it.` : (hint ?? 'Pick from the list, or add a missing one as your own skill.'))}
      </span>
    </div>
  );
}
