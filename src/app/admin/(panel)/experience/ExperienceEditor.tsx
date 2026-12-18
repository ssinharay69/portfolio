'use client';
import { useEffect, useState } from 'react';
import { importFromResume, saveExperience } from '@/lib/admin/actions';
import {
  COMMIT_PREFIXES,
  experienceSchema,
  type ExperienceDraft,
  type JobDraft,
} from '@/lib/admin/schemas';
import { AddButton, DraftChrome, Field, Split, StringList, Switch, Tools } from '../_ui/controls';
import { sortJobs } from '@/lib/jobOrder';
import { takeImport } from '../_ui/resumeHandoff';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

const fmt = (v: string) => {
  if (!v) return '—';
  const [y, m] = v.split('-');
  return new Date(+y, +m - 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' });
};
const blank = (): JobDraft => ({
  company: '',
  roles: [{ title: '', start: '' }],
  start: '',
  end: '',
  current: false,
  commits: [],
  highlights: [],
  tech: '',
});

export function ExperienceEditor({ initial }: { initial: ExperienceDraft }) {
  const d = useDraft(initial, experienceSchema, saveExperience);
  const [sel, setSel] = useState(0);
  const [note, setNote] = useState('');
  const jobs = d.draft.jobs;
  // Jobs keep themselves in HISTORY order (current first, then by dates);
  // the selection follows the job being edited when a date change moves it.
  const setJobs = (next: JobDraft[], focus: JobDraft | undefined = next[sel]) => {
    const sorted = sortJobs(next);
    d.update(() => ({ jobs: sorted }));
    setSel(Math.max(0, focus ? sorted.indexOf(focus) : 0));
  };
  const fromResume = async () => {
    setNote('Reading your resume…');
    const r = await importFromResume();
    if (!r.ok) return setNote(r.message);
    addJobs(r.jobs);
  };
  const addJobs = (parsed: Extract<Awaited<ReturnType<typeof importFromResume>>, { ok: true }>['jobs']) => {
    const have = new Set(jobs.map((j) => j.company.toLowerCase()));
    const fresh: JobDraft[] = parsed
      .filter((j) => !have.has(j.company.toLowerCase()))
      .map((j) => ({
        company: j.company,
        roles: [{ title: j.title, start: '' }],
        start: j.start,
        end: j.end,
        current: j.current,
        commits: [],
        highlights: j.highlights,
        tech: j.tech,
      }));
    if (fresh.length) setJobs([...jobs, ...fresh]);
    setNote(fresh.length ? `Added ${fresh.length} job${fresh.length === 1 ? '' : 's'} from your resume. Long bullets are shortened to fit; review, then save.` : 'Every company in your resume is already here.');
  };
  useEffect(() => {
    const got = takeImport('jobs');
    if (got) addJobs(got);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const job = jobs[sel];
  const set = (patch: Partial<JobDraft>) => setJobs(replaceAt(jobs, sel, patch));
  const e = (k: string) => d.err(`jobs.${sel}.${k}`);

  return (
    <>
      <Split
        items={jobs}
        selected={sel}
        onSelect={setSel}
        title={(j) => j.company}
        sub={(j) =>
          `${j.roles[0]?.title || 'Role'} · ${fmt(j.start)} – ${j.current ? 'now' : fmt(j.end)}`
        }
        tags={(j) => (
          <>
            {j.current ? <span className="tag g">Current</span> : null}
            {j.roles.length > 1 ? (
              <span className="tag b">{`${j.roles.length - 1} promotion${j.roles.length > 2 ? 's' : ''}`}</span>
            ) : null}
          </>
        )}
        bad={(i) => Object.keys(d.errors).some((k) => k.startsWith(`jobs.${i}.`))}
        addLabel="Add job"
        onAdd={() => {
          const fresh = blank();
          setJobs([fresh, ...jobs], fresh);
        }}
        header={
          job ? (
            <Tools
              index={sel}
              count={jobs.length}
              noun="job"
              onRemove={() => {
                const rest = removeAt(jobs, sel);
                setJobs(rest, rest[Math.min(sel, rest.length - 1)]);
              }}
            />
          ) : null
        }
      >
        {job ? (
          <>
            <div className="g2">
              <Field
                label="Company"
                span
                value={job.company}
                onChange={(company) => set({ company })}
                error={e('company')}
              />
              <Field
                label="Start"
                type="month"
                value={job.start}
                onChange={(start) => set({ start })}
                error={e('start')}
              />
              {job.current ? (
                <div className="f">
                  <span className="lbl">End</span>
                  <span className="ro">now</span>
                </div>
              ) : (
                <Field
                  label="End"
                  type="month"
                  value={job.end}
                  onChange={(end) => set({ end })}
                  error={e('end')}
                />
              )}
              <div className="span2">
                <Switch
                  label="This is my current job"
                  hint="Shows “now” instead of an end date."
                  checked={job.current}
                  onChange={(current) => set({ current })}
                />
              </div>
            </div>

            <div style={{ marginTop: 22 }}>
              <div className="lbl">Roles</div>
              <p className="hint" style={{ margin: '2px 0 8px' }}>
                Newest first. The top one shows on the row; a promotion adds a “promoted to” line in
                the details.
              </p>
              <div className="items">
                {job.roles.map((r, i) => {
                  const oldest = i === job.roles.length - 1;
                  return (
                    <div className="item" key={i}>
                      <div
                        className="body"
                        style={{
                          gridTemplateColumns: 'minmax(0, 1fr) 180px',
                          alignItems: 'center',
                        }}
                      >
                        <div className="f">
                          <input
                            aria-label={`Role ${i + 1} title`}
                            placeholder="Software Engineer II"
                            value={r.title}
                            aria-invalid={e(`roles.${i}.title`) ? true : undefined}
                            onChange={(ev) =>
                              set({ roles: replaceAt(job.roles, i, { title: ev.target.value }) })
                            }
                          />
                          {e(`roles.${i}.title`) ? (
                            <span className="f-err">{e(`roles.${i}.title`)}</span>
                          ) : null}
                        </div>
                        <div className="f">
                          {oldest ? (
                            <span className="ro hint">{`joined as this, ${fmt(job.start)}`}</span>
                          ) : (
                            <>
                              <input
                                type="month"
                                aria-label={`Role ${i + 1} from`}
                                value={r.start}
                                aria-invalid={e(`roles.${i}.start`) ? true : undefined}
                                onChange={(ev) =>
                                  set({
                                    roles: replaceAt(job.roles, i, { start: ev.target.value }),
                                  })
                                }
                              />
                              {e(`roles.${i}.start`) ? (
                                <span className="f-err">{e(`roles.${i}.start`)}</span>
                              ) : null}
                            </>
                          )}
                        </div>
                      </div>
                      <Tools
                        index={i}
                        count={job.roles.length}
                        noun="role"
                        onMove={(to) => set({ roles: move(job.roles, i, to) })}
                        onRemove={() =>
                          job.roles.length > 1 && set({ roles: removeAt(job.roles, i) })
                        }
                      />
                    </div>
                  );
                })}
              </div>
              {e('roles') ? <span className="f-err">{e('roles')}</span> : null}
              <AddButton onClick={() => set({ roles: [{ title: '', start: '' }, ...job.roles] })}>
                Add promotion
              </AddButton>
            </div>

            <div style={{ marginTop: 22 }}>
              <div className="lbl">Commit lines</div>
              <p className="hint" style={{ margin: '2px 0 8px' }}>
                One-line summaries under the company, like{' '}
                <code>perf: page load 1.88s to 602ms</code>. Add as many lines as you need.
              </p>
              <div className="items">
                {job.commits.map((c, i) => (
                  <div className="item" key={i}>
                    <div className="body" style={{ gridTemplateColumns: '120px minmax(0, 1fr)' }}>
                      <div className="f">
                        <select
                          aria-label={`Line ${i + 1} prefix`}
                          value={c.prefix}
                          aria-invalid={e(`commits.${i}.prefix`) ? true : undefined}
                          onChange={(ev) =>
                            set({
                              commits: replaceAt(job.commits, i, {
                                prefix: ev.target.value as JobDraft['commits'][number]['prefix'],
                              }),
                            })
                          }
                        >
                          {COMMIT_PREFIXES.map((p) => (
                            <option key={p} value={p}>
                              {p}
                            </option>
                          ))}
                        </select>
                      </div>
                      <div className="f">
                        <input
                          aria-label={`Line ${i + 1} text`}
                          placeholder="what you did, in one line"
                          maxLength={90}
                          value={c.message}
                          aria-invalid={e(`commits.${i}.message`) ? true : undefined}
                          onChange={(ev) =>
                            set({
                              commits: replaceAt(job.commits, i, { message: ev.target.value }),
                            })
                          }
                        />
                      </div>
                      {e(`commits.${i}.prefix`) || e(`commits.${i}.message`) ? (
                        <span className="f-err span2">
                          {e(`commits.${i}.prefix`) ?? e(`commits.${i}.message`)}
                        </span>
                      ) : null}
                    </div>
                    <Tools
                      index={i}
                      count={job.commits.length}
                      noun="line"
                      onMove={(to) => set({ commits: move(job.commits, i, to) })}
                      onRemove={() => set({ commits: removeAt(job.commits, i) })}
                    />
                  </div>
                ))}
              </div>
              {e('commits') ? <span className="f-err">{e('commits')}</span> : null}
              {job.commits.length < 6 ? (
                <AddButton
                  onClick={() =>
                    set({ commits: [...job.commits, { prefix: 'feat', message: '' }] })
                  }
                >
                  Add line
                </AddButton>
              ) : null}
            </div>
            <div style={{ marginTop: 22 }}>
              <div className="lbl" style={{ marginBottom: 8 }}>
                Highlights
              </div>
              <StringList
                items={job.highlights}
                noun="highlight"
                onChange={(highlights) => set({ highlights })}
                error={(i) => e(`highlights.${i}`)}
              />
              {e('highlights') ? <span className="f-err">{e('highlights')}</span> : null}
            </div>
            <div style={{ marginTop: 22 }}>
              <Field
                label="Tech stack"
                value={job.tech}
                onChange={(tech) => set({ tech })}
                hint="Comma-separated, shown in blue in the details."
                error={e('tech')}
              />
            </div>
          </>
        ) : null}
      </Split>
      <AddButton onClick={fromResume}>Import from resume</AddButton>
      {note ? <p className="hint">{note}</p> : null}
      <DraftChrome d={d} />
    </>
  );
}
