'use client';
import { useState } from 'react';
import { importFromResume, saveProjects } from '@/lib/admin/actions';
import { PROJECT_KINDS, PROJECT_STATUSES, projectsSchema, splitList, type ProjectDraft, type ProjectsDraft } from '@/lib/admin/schemas';
import { ImportBar, DraftChrome, Field, Split, Switch, Tools } from '../_ui/controls';
import { SkillInput } from '../_ui/SkillInput';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

const FEATURED = 4; // the homepage shows exactly this many
const blank = (archived: boolean): ProjectDraft => ({
  name: '',
  kind: 'side',
  summary: '',
  status: '',
  stack: '',
  description: '',
  tech: '',
  liveUrl: '',
  codeUrl: '',
  private: false,
  featured: false,
  archived,
});

export function ProjectsEditor({ initial }: { initial: ProjectsDraft }) {
  const d = useDraft(initial, projectsSchema, saveProjects);
  const [view, setView] = useState<'active' | 'archived'>('active');
  const [sel, setSel] = useState(0);
  const all = d.draft.projects;
  const setAll = (projects: ProjectDraft[]) => d.update(() => ({ projects }));
  const [note, setNote] = useState('');
  const fromResume = async () => {
    setNote('Reading your resume…');
    const r = await importFromResume();
    if (!r.ok) return setNote(r.message);
    const have = new Set(all.map((x) => x.name));
    const fresh: ProjectDraft[] = r.projects
      .filter((x) => !have.has(x.name))
      .map((x) => ({ ...blank(false), name: x.name, stack: x.stack, description: x.description, liveUrl: x.liveUrl }));
    if (fresh.length) setAll([...fresh, ...all]);
    setNote(fresh.length ? `Added ${fresh.length} project${fresh.length === 1 ? '' : 's'} from your resume. Check the links and tech, then save.` : 'Every project in your resume is already here.');
  };
  const p = all[sel];
  const set = (patch: Partial<ProjectDraft>) => setAll(replaceAt(all, sel, patch));
  const e = (k: string) => d.err(`projects.${sel}.${k}`);
  const featured = all.filter((x) => x.featured && !x.archived).length;
  const inView = (x: ProjectDraft) => (view === 'archived') === x.archived;
  const count = (v: 'active' | 'archived') => all.filter((x) => (v === 'archived') === x.archived).length;

  return (
    <>
      <ImportBar onClick={fromResume} note={note} />
      <div className="row-between" style={{ marginBottom: 14, flexWrap: 'wrap' }}>
        <div className="seg" role="group" aria-label="Show">
          {(['active', 'archived'] as const).map((v) => (
            <button
              type="button"
              key={v}
              aria-pressed={view === v}
              onClick={() => {
                setView(v);
                const first = all.findIndex((x) => (v === 'archived') === x.archived);
                setSel(first < 0 ? 0 : first);
              }}
            >
              {v === 'active' ? 'Active' : 'Archived'} ({count(v)})
            </button>
          ))}
        </div>
        <span className={`hint${featured === FEATURED ? '' : ' warn'}`} role="status">
          {featured === FEATURED ? `${FEATURED} of ${FEATURED} featured on the homepage` : `${featured} featured — the homepage is designed for exactly ${FEATURED}`}
        </span>
      </div>

      <Split
        items={all}
        selected={sel}
        onSelect={setSel}
        visible={inView}
        search
        title={(x) => x.name}
        sub={(x) => x.description || 'No description yet'}
        tags={(x) => (
          <>
            {x.status ? <span className="tag">{x.status}</span> : null}
            <span className="tag b">{x.kind}</span>
            {x.featured && !x.archived ? <span className="tag g">Featured</span> : null}
            {x.private ? <span className="tag">Private</span> : null}
          </>
        )}
        bad={(i) => Object.keys(d.errors).some((k) => k.startsWith(`projects.${i}.`))}
        addLabel="Add"
        onAdd={() => {
          setAll([blank(view === 'archived'), ...all]);
          setSel(0);
        }}
        header={
          p ? (
            <Tools
              index={sel}
              count={all.length}
              noun="project"
              onMove={(to) => {
                setAll(move(all, sel, to));
                setSel(to);
              }}
              onRemove={() => {
                if (!confirm(`Delete ${p.name || 'this project'} when you save? Archive it instead to keep it.`)) return;
                setAll(removeAt(all, sel));
                setSel(Math.max(0, Math.min(sel, all.length - 2)));
              }}
            />
          ) : null
        }
      >
        {p ? (
          <>
            <div className="g2">
              <Field label="Name" value={p.name} onChange={(name) => set({ name })} hint="Lowercase and hyphenated, like expense-master." error={e('name')} />
              <Field label="Kind" options={PROJECT_KINDS} value={p.kind} onChange={(kind) => set({ kind: kind as ProjectDraft['kind'] })} />
              <Field
                label="Status"
                options={['', ...PROJECT_STATUSES]}
                value={p.status}
                onChange={(status) => set({ status: status as ProjectDraft['status'] })}
                hint="Small text above the name, on the projects page only."
              />
              <Field
                label="One-line summary"
                span
                max={100}
                placeholder="e.g. splits shared expenses and settles who owes whom"
                value={p.summary}
                onChange={(summary) => set({ summary })}
                hint="Shown under the project list while a visitor hovers the project. Empty = says where a click goes."
                error={e('summary')}
              />
              <Field label="Description" span area rows={3} max={600} value={p.description} onChange={(description) => set({ description })} hint="Shown when a visitor opens the project's details." error={e('description')} />
              <SkillInput key={`stack-${sel}`} label="Short stack" limit={3} items={splitList(p.stack)} onChange={(v) => set({ stack: v.join(', ') })} hint="Two or three skills shown in the row." error={e('stack')} />
              <SkillInput key={`tech-${sel}`} label="Full tech stack" items={splitList(p.tech)} onChange={(v) => set({ tech: v.join(', ') })} hint="Shown in the details." error={e('tech')} />
              <Field label="Live URL" type="url" placeholder="https://" value={p.liveUrl} onChange={(liveUrl) => set({ liveUrl })} hint="Empty = no link." error={e('liveUrl')} />
              <Field label="Code URL" type="url" placeholder="https://" value={p.codeUrl} onChange={(codeUrl) => set({ codeUrl })} error={e('codeUrl')} />
            </div>
            <div className="g2" style={{ marginTop: 20 }}>
              <Switch label="Featured on the homepage" hint={`The homepage shows ${FEATURED}.`} checked={p.featured} onChange={(featured) => set({ featured })} />
              <Switch label="Private (client work)" hint="Hides the links even if URLs are set." checked={p.private} onChange={(v) => set({ private: v })} />
              <Switch label="Archived" hint="Hidden from the site; kept here." checked={p.archived} onChange={(archived) => set({ archived })} />
            </div>
          </>
        ) : null}
      </Split>
      <DraftChrome d={d} />
    </>
  );
}
