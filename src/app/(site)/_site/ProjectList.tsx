'use client';
import { type ReactNode, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { ProjectItem, ProjectKind } from '@/lib/data/types';
import { decode } from './decode';
import { slide } from './drawer';
import { Typed } from './Typed';

type Filter = 'all' | ProjectKind;
const FILTERS: Filter[] = ['all', 'work', 'side', 'college'];

/** Where a click on the row's name goes. */
function rowHint(p: ProjectItem) {
  if (p.liveUrl) return 'opens the live site';
  if (p.codeUrl) return 'opens the code';
  return p.kind === 'work' ? 'client work: details only' : 'no live link: details only';
}

/** The name decodes when the mouse enters its row, or the keyboard reaches its link. Not on touch, where it would play on every tap. */
function decodeName(row: Element) {
  const name = row.querySelector<HTMLElement>('.pname > span');
  if (name) decode(name);
}

/** A project's description: slides open and shut once its [+] is clicked; the first collapse after hydration is instant. */
function Details({ id, open, clicked, children }: { id: string; open: boolean; clicked: boolean; children: ReactNode }) {
  const ref = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el || !clicked) return;
    el.hidden = false; // React has just hidden it: keep it until the drawer is shut
    slide(el, open, () => (el.hidden = !open));
  }, [open, clicked]);
  return (
    <div className="pdesc" id={id} ref={ref} hidden={!open}>
      {children}
    </div>
  );
}

/**
 * The `ls -l` project listing, shared by the homepage (EXAMPLES) and /projects.
 * Without JS every description is shown open and filters are not offered; with JS
 * descriptions collapse behind [+] and the line under the list shows the hovered project's
 * one-line summary from the admin; on a link, or without a summary, it says where a click goes.
 * The small status above each name is for /projects only (`withStatus`).
 */
export function ProjectList({ projects, withFilters = false, wide = false, withStatus = false }: { projects: ProjectItem[]; withFilters?: boolean; wide?: boolean; withStatus?: boolean }) {
  const [ready, setReady] = useState(false);
  const [open, setOpen] = useState<Record<string, boolean>>({});
  const [filter, setFilter] = useState<Filter>('all');
  const [hint, setHint] = useState('');
  const idle = projects.some((p) => p.summary) ? 'hover a project to see what it is' : 'hover a project to see where it goes';

  // eslint-disable-next-line react-hooks/set-state-in-effect -- switch from the no-JS layout once hydrated
  useEffect(() => setReady(true), []);

  const shown = projects.filter((p) => filter === 'all' || p.kind === filter);
  const kinds = new Set(projects.map((p) => p.kind));

  // a long summary wraps: keep room for its second line, so nothing below moves while hovering
  const wraps = projects.some((p) => p.summary && p.name.length + p.summary.length > 70);

  return (
    <>
      {withFilters && ready ? (
        <p className="cmd">
          <span className="p" aria-hidden="true">
            $
          </span>{' '}
          <b>ls</b> -l ~/projects
          {FILTERS.filter((f) => f === 'all' || kinds.has(f)).map((f) => (
            <span key={f}>
              {' '}
              <span className="opt">
                <span className="br">[</span>
                <button type="button" className="filter" aria-pressed={filter === f} onClick={() => setFilter(f)}>
                  --{f}
                </button>
                <span className="br">]</span>
              </span>
            </span>
          ))}
        </p>
      ) : withFilters ? (
        <p className="cmd">
          <span className="p" aria-hidden="true">
            $
          </span>{' '}
          <b>ls</b> -l ~/projects
        </p>
      ) : null}
      {withFilters ? (
        <p className="total" aria-live="polite">
          total {shown.length}
        </p>
      ) : null}

      <div className={`ls${wide ? ' wide' : ''}`}>
        <div className="ls-head" aria-hidden="true">
          <span>kind</span>
          <span>stack</span>
          <span>name</span>
          <span />
        </div>
        {shown.map((p) => {
          const isOpen = !ready || !!open[p.id];
          const link = p.liveUrl ?? p.codeUrl;
          const say = (el: Element | null) => setHint(`${p.name}/  ${(el as HTMLElement | null)?.dataset.hint ?? (p.summary || rowHint(p))}`);
          const status = withStatus ? p.status : null;
          return (
            <div
              className={status ? 'proj has-st' : 'proj'}
              key={p.id}
              onPointerEnter={(e) => e.pointerType === 'mouse' && decodeName(e.currentTarget)}
              onPointerOver={(e) => say((e.target as Element).closest('[data-hint]'))}
              onFocus={(e) => {
                say((e.target as Element).closest('[data-hint]'));
                if (e.target.matches('.pname:focus-visible')) decodeName(e.currentTarget);
              }}
              onPointerLeave={() => setHint('')}
              onBlur={() => setHint('')}
            >
              <span className="kind">{p.kind}</span>
              <span className="stack-c">
                <Typed text={p.stack} />
              </span>
              {status ? <span className={`st ${status.replace(' ', '-')}`}>{status}</span> : null}
              {link ? (
                <a className="pname" href={link} target="_blank" rel="noreferrer">
                  <Typed text={`${p.name}/`} />
                </a>
              ) : (
                <span className="pname private">
                  <Typed text={`${p.name}/`} />
                </span>
              )}
              <span className="acts">
                {p.liveUrl ? (
                  <a href={p.liveUrl} target="_blank" rel="noreferrer" data-hint="opens the live site">
                    live
                  </a>
                ) : null}
                {p.codeUrl ? (
                  <a href={p.codeUrl} target="_blank" rel="noreferrer" data-hint="opens the code">
                    code
                  </a>
                ) : null}
                {!p.liveUrl && !p.codeUrl ? <span className="priv">{p.private || p.kind === 'work' ? 'private' : 'no link'}</span> : null}
                {ready ? (
                  <button
                    type="button"
                    className="more"
                    aria-expanded={isOpen}
                    aria-controls={`pd-${p.id}`}
                    aria-label={`details for ${p.name}`}
                    data-hint="shows what it is and how it's built"
                    onClick={() => setOpen((o) => ({ ...o, [p.id]: !o[p.id] }))}
                  />
                ) : null}
              </span>
              <Details id={`pd-${p.id}`} open={isOpen} clicked={p.id in open}>
                {p.description}
                {p.tech.length > 0 ? <span className="stack">{p.tech.join(', ')}</span> : null}
              </Details>
            </div>
          );
        })}
        <p className={wraps ? 'ls-hint two' : 'ls-hint'} aria-live="polite">
          {ready ? hint || idle : ''}
        </p>
      </div>
    </>
  );
}
