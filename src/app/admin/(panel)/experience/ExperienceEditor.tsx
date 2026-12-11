'use client';
import { useState } from 'react';
import { saveExperience } from '@/lib/admin/actions';
import { COMMIT_PREFIXES, experienceSchema, type ExperienceDraft, type JobDraft } from '@/lib/admin/schemas';
import { DraftChrome, Field, Split, StringList, Switch, Tools } from '../_ui/controls';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

const fmt = (v: string) => {
  if (!v) return '—';
  const [y, m] = v.split('-');
  return new Date(+y, +m - 1).toLocaleString('en-GB', { month: 'short', year: 'numeric' });
};
const blank: JobDraft = { company: '', role: '', start: '', end: '', current: false, prefix: 'feat', message: '', highlights: [], tech: '' };

export function ExperienceEditor({ initial }: { initial: ExperienceDraft }) {
  const d = useDraft(initial, experienceSchema, saveExperience);
  const [sel, setSel] = useState(0);
  const jobs = d.draft.jobs;
  const setJobs = (next: JobDraft[]) => d.update(() => ({ jobs: next }));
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
        sub={(j) => `${j.role || 'Role'} · ${fmt(j.start)} – ${j.current ? 'now' : fmt(j.end)}`}
        tags={(j) => (j.current ? <span className="tag g">Current</span> : null)}
        bad={(i) => Object.keys(d.errors).some((k) => k.startsWith(`jobs.${i}.`))}
        addLabel="Add job"
        onAdd={() => {
          setJobs([{ ...blank, highlights: [] }, ...jobs]);
          setSel(0);
        }}
        header={
          job ? (
            <Tools
              index={sel}
              count={jobs.length}
              noun="job"
              onMove={(to) => {
                setJobs(move(jobs, sel, to));
                setSel(to);
              }}
              onRemove={() => {
                setJobs(removeAt(jobs, sel));
                setSel(Math.max(0, Math.min(sel, jobs.length - 2)));
              }}
            />
          ) : null
        }
      >
        {job ? (
          <>
            <div className="g2">
              <Field label="Company" value={job.company} onChange={(company) => set({ company })} error={e('company')} />
              <Field label="Role" value={job.role} onChange={(role) => set({ role })} error={e('role')} />
              <Field label="Start" type="month" value={job.start} onChange={(start) => set({ start })} error={e('start')} />
              {job.current ? (
                <div className="f">
                  <span className="lbl">End</span>
                  <span className="ro">now</span>
                </div>
              ) : (
                <Field label="End" type="month" value={job.end} onChange={(end) => set({ end })} error={e('end')} />
              )}
              <div className="span2">
                <Switch label="This is my current job" hint="Shows “now” instead of an end date." checked={job.current} onChange={(current) => set({ current })} />
              </div>
              <Field label="Prefix" options={COMMIT_PREFIXES} value={job.prefix} onChange={(prefix) => set({ prefix: prefix as JobDraft['prefix'] })} hint="The word before the summary, like a commit." />
              <Field label="Summary" max={90} value={job.message} onChange={(message) => set({ message })} hint="One line under the company name." error={e('message')} />
            </div>
            <div style={{ marginTop: 22 }}>
              <div className="lbl" style={{ marginBottom: 8 }}>
                Highlights
              </div>
              <StringList items={job.highlights} noun="highlight" onChange={(highlights) => set({ highlights })} error={(i) => e(`highlights.${i}`)} />
              {e('highlights') ? <span className="f-err">{e('highlights')}</span> : null}
            </div>
            <div style={{ marginTop: 22 }}>
              <Field label="Tech stack" value={job.tech} onChange={(tech) => set({ tech })} hint="Comma-separated, shown in blue in the details." error={e('tech')} />
            </div>
          </>
        ) : null}
      </Split>
      <DraftChrome d={d} />
    </>
  );
}
