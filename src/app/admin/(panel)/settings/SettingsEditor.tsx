'use client';
import { cx } from '@/lib/cx';
import { useRef, useState, useTransition } from 'react';
import { ExternalLink, FileText, Trash2, Upload } from 'lucide-react';
import { importFromResume, removeResume, saveSwitches, uploadResume } from '@/lib/admin/actions';
import {
  RESUME_MAX_BYTES,
  switchesSchema,
  type ResumeInfo,
  type SwitchesDraft,
} from '@/lib/admin/schemas';
import { DraftChrome, Panel, Switch } from '../_ui/controls';
import { useDraft } from '../_ui/useDraft';
import { stashImport } from '../_ui/resumeHandoff';
import Link from 'next/link';

const kb = (n: number) =>
  n < 1048576 ? `${Math.round(n / 1024)} KB` : `${(n / 1048576).toFixed(1)} MB`;
const when = (iso: string) =>
  new Date(iso).toLocaleString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });

export function SettingsEditor({
  initial,
  resume: initialResume,
}: {
  initial: SwitchesDraft;
  resume: ResumeInfo;
}) {
  const d = useDraft(initial, switchesSchema, saveSwitches);
  const s = d.draft;
  const set = (patch: Partial<SwitchesDraft>) => d.update((x) => ({ ...x, ...patch }));

  // the resume uploads on its own, right away (a file isn't part of the save bar's draft)
  const [resume, setResume] = useState(initialResume);
  const [note, setNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const [busy, start] = useTransition();
  const input = useRef<HTMLInputElement>(null);

  const [found, setFound] = useState<{ skills: number; jobs: number; projects: number } | null>(null);
  const [importNote, setImportNote] = useState<{ text: string; bad?: boolean } | null>(null);
  const importAll = () => {
    setFound(null);
    setImportNote({ text: 'Reading your resume…' });
    start(async () => {
      const r = await importFromResume().catch(() => null);
      if (!r || !r.ok) return setImportNote({ text: r ? r.message : 'Could not reach the server. Try again.', bad: true });
      stashImport(r);
      setFound({ skills: r.skills.length, jobs: r.jobs.length, projects: r.projects.length });
      setImportNote({ text: 'Read. Nothing is saved yet: open each screen to review its draft, then save.' });
    });
  };
  const upload = (file: File | undefined) => {
    if (!file) return;
    if (file.size > RESUME_MAX_BYTES)
      return setNote({ text: `That file is ${kb(file.size)}. The limit is 4 MB.`, bad: true });
    if (file.type && file.type !== 'application/pdf')
      return setNote({ text: 'Pick a PDF file.', bad: true });
    const form = new FormData();
    form.append('file', file);
    setNote({ text: `Uploading ${file.name}…` });
    start(async () => {
      const res = await uploadResume(form).catch(() => ({
        ok: false as const,
        message: 'Could not reach the server. Try again.',
      }));
      if (input.current) input.current.value = '';
      if (!res.ok) return setNote({ text: res.message, bad: true });
      setResume(res.resume);
      setNote({ text: 'Uploaded. /resume.pdf now serves this file.' });
    });
  };

  const remove = () => {
    if (
      !confirm(
        'Remove the resume? /resume.pdf will stop working and the site hides its resume links.'
      )
    )
      return;
    start(async () => {
      const res = await removeResume().catch(() => ({
        ok: false as const,
        message: 'Could not reach the server. Try again.',
      }));
      if (!res.ok) return setNote({ text: res.message, bad: true });
      setResume(null);
      setNote({ text: 'Resume removed.' });
    });
  };

  return (
    <>
      <Panel
        title="Import from resume"
        sub="Reads the uploaded PDF and drafts Skills, Experience and Projects. Nothing is saved until you save each screen; items you already have are skipped."
      >
        <div className="row-between" style={{ justifyContent: 'flex-start', gap: 12, flexWrap: 'wrap' }}>
          <button type="button" className="btn btn-s" disabled={busy || !resume} onClick={importAll}>
            Import from resume
          </button>
          {found ? (
            <span className="hint" style={{ margin: 0 }}>
              <Link href="/admin/skills">{found.skills} skill groups</Link> ·{' '}
              <Link href="/admin/experience">{found.jobs} jobs</Link> ·{' '}
              <Link href="/admin/projects">{found.projects} projects</Link>
            </span>
          ) : !resume ? (
            <span className="hint" style={{ margin: 0 }}>Upload a resume below first.</span>
          ) : null}
        </div>
        {importNote ? (
          <p className={cx('hint', importNote.bad && 'bad')} role="status" style={{ margin: '10px 0 0' }}>
            {importNote.text}
          </p>
        ) : null}
      </Panel>

      <Panel
        title="Resume"
        sub={
          <>
            The PDF behind <code>/resume.pdf</code>, the HISTORY link and the terminal&apos;s{' '}
            <code>resume</code> command. PDF only, up to 4 MB.
          </>
        }
      >
        <div className="file-row">
          <div className="file-ic">
            <FileText className="lucide" aria-hidden="true" />
          </div>
          <div className="grow">
            {resume ? (
              <>
                <b>{resume.name}</b>
                <span className="hint">
                  {kb(resume.size)} · uploaded {when(resume.uploadedAt)}
                </span>
              </>
            ) : (
              <>
                <b>No resume uploaded</b>
                <span className="hint">The site hides its resume links until you upload one.</span>
              </>
            )}
          </div>
          <div className="file-acts">
            {resume ? (
              <a className="btn btn-q" href="/resume.pdf" target="_blank" rel="noreferrer">
                <ExternalLink className="lucide" aria-hidden="true" />
                Open
              </a>
            ) : null}
            <label className={cx('btn btn-s', busy && 'is-busy')}>
              <Upload className="lucide" aria-hidden="true" />
              {resume ? 'Replace' : 'Upload PDF'}
              <input
                ref={input}
                type="file"
                accept="application/pdf,.pdf"
                className="file-in"
                disabled={busy}
                onChange={(e) => upload(e.target.files?.[0])}
              />
            </label>
            {resume ? (
              <button
                type="button"
                className="ico del"
                aria-label="Remove resume"
                title="Remove resume"
                disabled={busy}
                onClick={remove}
              >
                <Trash2 className="lucide" aria-hidden="true" />
              </button>
            ) : null}
          </div>
        </div>
        {note ? (
          <p className={cx('hint', note.bad && 'bad')} role="status" style={{ margin: '10px 0 0' }}>
            {note.text}
          </p>
        ) : null}
      </Panel>

      <Panel title="Switches" sub="Saved with the save bar, like the other screens.">
        <div className="g1">
          <Switch
            label="Count visitors"
            hint="Anonymous page views for the Dashboard: no cookies, no IP addresses stored. Off means nothing new is recorded."
            checked={s.analyticsEnabled}
            onChange={(analyticsEnabled) => set({ analyticsEnabled })}
          />
          <Switch
            label="Show now playing"
            hint="The Spotify line in the status bar at the bottom of the site. Off hides it."
            checked={s.showNowPlaying}
            onChange={(showNowPlaying) => set({ showNowPlaying })}
          />
        </div>
      </Panel>
      <DraftChrome d={d} />
    </>
  );
}
