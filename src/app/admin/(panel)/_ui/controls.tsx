'use client';
import { useEffect, useId, useState, type ReactNode } from 'react';
import { ArrowDown, ArrowUp, CircleAlert, CircleCheck, CircleDot, FileText, MousePointerClick, Plus, Trash2, X } from 'lucide-react';
import { move, removeAt, type Toast } from './useDraft';

/* ---------- layout ---------- */
export function Panel({ title, sub, children, flush }: { title?: string; sub?: ReactNode; children: ReactNode; flush?: boolean }) {
  return (
    <section className="panel">
      {title ? (
        <div className="panel-h">
          <h2>{title}</h2>
          {sub ? <p>{sub}</p> : null}
        </div>
      ) : null}
      <div className={`panel-b${flush ? ' flush' : ''}`}>{children}</div>
    </section>
  );
}

/* ---------- fields ---------- */
type Common = { label: string; hint?: ReactNode; error?: string; span?: boolean; placeholder?: string };

export function Field({
  label,
  hint,
  error,
  span,
  placeholder,
  value,
  onChange,
  type = 'text',
  max,
  area,
  rows = 3,
  options,
}: Common & { value: string; onChange: (v: string) => void; type?: string; max?: number; area?: boolean; rows?: number; options?: readonly string[] }) {
  const id = useId();
  const hid = `${id}-h`;
  const describedBy = error || hint ? hid : undefined;
  const props = { id, value, placeholder, 'aria-invalid': error ? true : undefined, 'aria-describedby': describedBy } as const;
  return (
    <div className={`f${span ? ' span2' : ''}`}>
      <div className="row-between">
        <label htmlFor={id}>{label}</label>
        {max ? <span className={`cnt${value.length > max ? ' over' : ''}`}>{`${value.length}/${max}`}</span> : null}
      </div>
      {options ? (
        <select {...props} onChange={(e) => onChange(e.target.value)}>
          {options.map((o) => (
            <option key={o} value={o}>
              {o || 'none'}
            </option>
          ))}
        </select>
      ) : area ? (
        <textarea {...props} rows={rows} onChange={(e) => onChange(e.target.value)} />
      ) : (
        <input {...props} type={type} onChange={(e) => onChange(e.target.value)} />
      )}
      {error ? (
        <span id={hid} className="f-err">
          {error}
        </span>
      ) : hint ? (
        <span id={hid} className="hint">
          {hint}
        </span>
      ) : null}
    </div>
  );
}

/** A number box that allows empty (null). Keeps what's typed until it parses, so "-" or "1." aren't wiped. */
export function NumberField({ value, onChange, ...rest }: Common & { value: number | null; onChange: (v: number | null) => void }) {
  const show = (v: number | null) => (v === null || Number.isNaN(v) ? '' : String(v));
  const [text, setText] = useState(show(value));
  const [prev, setPrev] = useState(value);
  if (!Object.is(prev, value)) {
    // the value changed from outside (discard, save): follow it, unless it already matches what's typed
    setPrev(value);
    const typed = text.trim() === '' ? null : Number(text);
    if (!Object.is(typed, value)) setText(show(value));
  }
  return (
    <Field
      {...rest}
      type="text"
      value={text}
      onChange={(v) => {
        setText(v);
        const t = v.trim();
        if (t === '') onChange(null);
        else if (!Number.isNaN(Number(t))) onChange(Number(t));
      }}
    />
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="f">
      <label className="sw">
        <input type="checkbox" checked={checked} onChange={(e) => onChange(e.target.checked)} />
        <span className="t" />
        <span className="l">{label}</span>
      </label>
      {hint ? <span className="hint">{hint}</span> : null}
    </div>
  );
}

/* ---------- ordered lists ---------- */
export function Tools({ index, count, onMove, onRemove, noun }: { index: number; count: number; onMove?: (to: number) => void; onRemove: () => void; noun: string }) {
  return (
    <div className="tools">
      {onMove ? (
        <>
          <button type="button" className="ico" aria-label={`Move ${noun} up`} title="Move up" disabled={index === 0} onClick={() => onMove(index - 1)}>
            <ArrowUp className="lucide" aria-hidden="true" />
          </button>
          <button type="button" className="ico" aria-label={`Move ${noun} down`} title="Move down" disabled={index === count - 1} onClick={() => onMove(index + 1)}>
            <ArrowDown className="lucide" aria-hidden="true" />
          </button>
        </>
      ) : null}
      <button type="button" className="ico del" aria-label={`Remove ${noun}`} title="Remove" onClick={onRemove}>
        <Trash2 className="lucide" aria-hidden="true" />
      </button>
    </div>
  );
}

/** Top-of-screen bar: pulls this screen's items from the uploaded resume as an unsaved draft. */
export function ImportBar({ onClick, note }: { onClick: () => void; note: string }) {
  return (
    <div className="row-between" style={{ marginBottom: 14, gap: 12, flexWrap: 'wrap', justifyContent: 'flex-start' }}>
      <button type="button" className="btn btn-s" onClick={onClick}>
        <FileText className="lucide" aria-hidden="true" />
        Import from resume
      </button>
      {note ? (
        <span className="hint" role="status" style={{ margin: 0 }}>
          {note}
        </span>
      ) : null}
    </div>
  );
}

export function AddButton({ children, onClick }: { children: ReactNode; onClick: () => void }) {
  return (
    <button type="button" className="add" onClick={onClick}>
      <Plus className="lucide" aria-hidden="true" />
      {children}
    </button>
  );
}

/** A reorderable list of one-line strings (highlights). */
export function StringList({ items, onChange, noun, error }: { items: string[]; onChange: (v: string[]) => void; noun: string; error: (i: number) => string | undefined }) {
  const [focusLast, setFocusLast] = useState(false);
  return (
    <div>
      <div className="items">
        {items.map((v, i) => (
          <div className="item" key={i}>
            <div className="body">
              <input
                aria-label={`${noun} ${i + 1}`}
                placeholder={`Write a ${noun}`}
                value={v}
                aria-invalid={error(i) ? true : undefined}
                autoFocus={focusLast && i === items.length - 1}
                onChange={(e) => onChange(items.map((x, k) => (k === i ? e.target.value : x)))}
              />
              {error(i) ? <span className="f-err">{error(i)}</span> : null}
            </div>
            <Tools index={i} count={items.length} noun={noun} onMove={(to) => onChange(move(items, i, to))} onRemove={() => onChange(removeAt(items, i))} />
          </div>
        ))}
      </div>
      <AddButton
        onClick={() => {
          setFocusLast(true);
          onChange([...items, '']);
        }}
      >
        Add {noun}
      </AddButton>
    </div>
  );
}

/* ---------- list on the left, editor on the right ---------- */
export function Split<T>({
  items,
  selected,
  onSelect,
  title,
  sub,
  tags,
  visible,
  bad,
  search,
  addLabel,
  onAdd,
  header,
  children,
}: {
  items: T[];
  selected: number;
  onSelect: (i: number) => void;
  title: (x: T) => string;
  sub: (x: T) => string;
  tags?: (x: T) => ReactNode;
  visible?: (x: T) => boolean;
  bad?: (i: number) => boolean;
  search?: boolean;
  addLabel?: string;
  onAdd?: () => void;
  header?: ReactNode; // the move/remove tools for the open item
  children: ReactNode; // the open item's fields
}) {
  const [q, setQ] = useState('');
  const shown = items.map((x, i) => [x, i] as const).filter(([x]) => (!visible || visible(x)) && (!q || title(x).toLowerCase().includes(q.toLowerCase())));
  const open = items[selected] !== undefined && shown.some(([, i]) => i === selected);
  return (
    <div className="split">
      <div className="list">
        <div className="list-h">
          {search ? <input placeholder="Search" aria-label="Search" value={q} onChange={(e) => setQ(e.target.value)} /> : <span className="hint" style={{ flex: 1 }}>{`${shown.length} items`}</span>}
          {onAdd ? (
            <button type="button" className="btn btn-s" onClick={() => (setQ(''), onAdd())}>
              <Plus className="lucide" aria-hidden="true" />
              {addLabel ?? 'Add'}
            </button>
          ) : null}
        </div>
        <div className="list-b">
          {shown.length ? (
            shown.map(([x, i]) => (
              <button type="button" key={i} className={`li${bad?.(i) ? ' bad' : ''}`} aria-current={String(i === selected) as 'true' | 'false'} onClick={() => onSelect(i)}>
                <div className="grow">
                  <div className="t">
                    {title(x) || 'Untitled'}
                    {tags?.(x)}
                  </div>
                  <div className="s">{sub(x)}</div>
                </div>
              </button>
            ))
          ) : (
            <div className="empty">Nothing here yet</div>
          )}
        </div>
      </div>
      <section className="panel">
        {open ? (
          <>
            <div className="ed-h">
              <h2>{title(items[selected]) || 'Untitled'}</h2>
              <div className="acts">{header}</div>
            </div>
            <div className="panel-b">{children}</div>
          </>
        ) : (
          <div className="empty">
            <div className="ic">
              <MousePointerClick className="lucide" aria-hidden="true" />
            </div>
            <b>Nothing selected</b>
            Pick an item on the left.
          </div>
        )}
      </section>
    </div>
  );
}

/* ---------- save bar + toast ---------- */
export function SaveBar({ dirty, pending, hasErrors, onSave, onDiscard }: { dirty: boolean; pending: boolean; hasErrors: boolean; onSave: () => void; onDiscard: () => void }) {
  return (
    <div className={`savebar${dirty ? ' show' : ''}${hasErrors ? ' bad' : ''}`} role="region" aria-label="Unsaved changes" aria-hidden={!dirty} inert={!dirty}>
      <span className="t">
        {hasErrors ? <CircleAlert className="lucide" aria-hidden="true" /> : <CircleDot className="lucide" aria-hidden="true" />}
        {hasErrors ? 'Fix the highlighted fields' : 'Unsaved changes'}
      </span>
      <button type="button" className="btn btn-q" onClick={onDiscard} disabled={pending}>
        Discard
      </button>
      <button type="button" className="btn btn-p" onClick={onSave} disabled={pending}>
        {pending ? 'Saving…' : 'Save'}
        <kbd>Ctrl S</kbd>
      </button>
    </div>
  );
}

export function ToastView({ toast }: { toast: Toast }) {
  return (
    <div className={`toast${toast?.show ? ' show' : ''}${toast?.bad ? ' bad' : ''}`} role="status" aria-live="polite">
      {toast?.bad ? <CircleAlert className="lucide" aria-hidden="true" /> : <CircleCheck className="lucide" aria-hidden="true" />}
      <span>{toast?.text ?? ''}</span>
    </div>
  );
}

/** The save bar and toast for one editor. */
export function DraftChrome({ d }: { d: { dirty: boolean; pending: boolean; hasErrors: boolean; save: () => void; discard: () => void; toast: Toast } }) {
  return (
    <>
      <SaveBar dirty={d.dirty} pending={d.pending} hasErrors={d.hasErrors} onSave={d.save} onDiscard={d.discard} />
      <ToastView toast={d.toast} />
    </>
  );
}

/**
 * Chip input for short tags (skills). Type and press Enter or comma to add; pasting
 * "a, b, c" adds three. Backspace in the empty box takes back the last chip.
 * Duplicates (ignoring case) are skipped.
 */
/** Looks up suggestions for what has been typed. Resolve with the matches; reject (or abort) when it can't. */
export type Suggest = (query: string, signal: AbortSignal) => Promise<string[]>;

export function ChipInput({ label, items, onChange, error, max = 40, placeholder = 'Type and press Enter', suggest }: { label: string; items: string[]; onChange: (v: string[]) => void; error?: string; max?: number; placeholder?: string; suggest?: Suggest }) {
  const id = useId();
  const listId = `${id}-sug`;
  const [text, setText] = useState('');
  const [options, setOptions] = useState<string[]>([]);
  const [active, setActive] = useState(-1);
  const [open, setOpen] = useState(false);
  const [off, setOff] = useState(false); // the lookup failed: say so, typing still works
  const have = new Set(items.map((x) => x.toLowerCase()));
  const shown = options.filter((o) => !have.has(o.toLowerCase()));

  // look up suggestions shortly after the typing stops; a newer keystroke cancels the older request
  useEffect(() => {
    const q = text.trim();
    if (!suggest || q.length < 2) return;
    const ac = new AbortController();
    const t = setTimeout(() => {
      suggest(q, ac.signal)
        .then((r) => {
          if (ac.signal.aborted) return;
          setOff(false);
          setOptions(r);
          setActive(-1);
          setOpen(true);
        })
        .catch(() => {
          if (ac.signal.aborted) return;
          setOff(true);
          setOptions([]);
          setOpen(false);
        });
    }, 200);
    return () => {
      clearTimeout(t);
      ac.abort();
    };
  }, [text, suggest]);

  const add = (raw: string) => {
    const have = new Set(items.map((x) => x.toLowerCase()));
    const next = [...items];
    for (const part of raw.split(',')) {
      const v = part.trim().slice(0, max);
      if (v && !have.has(v.toLowerCase())) {
        have.add(v.toLowerCase());
        next.push(v);
      }
    }
    if (next.length !== items.length) onChange(next);
    setText('');
    setOpen(false);
  };
  const listing = open && text.trim().length >= 2 && shown.length > 0;
  useEffect(() => {
    if (active >= 0) document.getElementById(`${listId}-${active}`)?.scrollIntoView({ block: 'nearest' });
  }, [active, listId]);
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
          placeholder={items.length ? '' : placeholder}
          aria-invalid={error ? true : undefined}
          {...(suggest ? { role: 'combobox', 'aria-autocomplete': 'list' as const, 'aria-expanded': listing, 'aria-controls': listId, 'aria-activedescendant': listing && active >= 0 ? `${listId}-${active}` : undefined } : {})}
          autoComplete="off"
          onChange={(e) => {
            if (e.target.value.includes(',')) return add(e.target.value);
            setText(e.target.value);
            if (e.target.value.trim().length < 2) setOpen(false);
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              add(listing && active >= 0 ? shown[active] : text);
            } else if (e.key === 'ArrowDown' && listing) {
              e.preventDefault();
              setActive((a) => (a + 1) % shown.length);
            } else if (e.key === 'ArrowUp' && listing) {
              e.preventDefault();
              setActive((a) => (a <= 0 ? shown.length - 1 : a - 1));
            } else if (e.key === 'Escape' && open) {
              e.preventDefault();
              setOpen(false);
            } else if (e.key === 'Backspace' && !text && items.length) {
              onChange(items.slice(0, -1));
            }
          }}
          onBlur={() => {
            setOpen(false);
            if (text.trim()) add(text);
          }}
        />
      </div>
      {listing ? (
        <ul className="chip-sug" id={listId} role="listbox" aria-label={`${label} suggestions`}>
          {shown.map((o, i) => (
            // mouse down (not click) so the input keeps focus and its blur doesn't add the half-typed text first
            <li key={o} id={`${listId}-${i}`} role="option" aria-selected={i === active} className={i === active ? 'on' : undefined} onMouseDown={(e) => { e.preventDefault(); add(o); }} onMouseEnter={() => setActive(i)}>
              {o}
            </li>
          ))}
        </ul>
      ) : null}
      </div>
      {error ? (
        <span className="f-err">{error}</span>
      ) : off ? (
        <span className="hint">Suggestions aren&apos;t available right now. Type a skill and press Enter.</span>
      ) : (
        <span className="hint">{suggest ? 'Pick a suggestion, or type your own and press Enter or comma. Backspace removes the last one.' : 'Enter or comma adds a skill. Backspace removes the last one.'}</span>
      )}
    </div>
  );
}
