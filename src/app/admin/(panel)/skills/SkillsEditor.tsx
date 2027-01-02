'use client';
import { useState } from 'react';
import { addOwnSkill, importFromResume, removeOwnSkill, saveSkills } from '@/lib/admin/actions';
import { SKILL_MAX, skillsSchema, type SkillGroupDraft, type SkillsDraft } from '@/lib/admin/schemas';
import { AddButton, ImportBar, DraftChrome, Field, Panel, Tools } from '../_ui/controls';
import { SkillInput } from '../_ui/SkillInput';
import { X } from 'lucide-react';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

/** stack: every unique tech from Experience, offered as a starting point while the list is empty. */
export function SkillsEditor({ initial, stack, ownSkills }: { initial: SkillsDraft; stack: string[]; ownSkills: string[] }) {
  const d = useDraft(initial, skillsSchema, saveSkills);
  const rows = d.draft.groups;
  const [own, setOwn] = useState(ownSkills);
  const [note, setNote] = useState('');
  const fromResume = async () => {
    setNote('Reading your resume…');
    const r = await importFromResume();
    if (!r.ok) return setNote(r.message);
    const have = new Set(d.draft.groups.map((g) => g.group.toLowerCase()));
    const fresh = r.skills.filter((g) => !have.has(g.group.toLowerCase()));
    d.update(() => ({ groups: [...d.draft.groups, ...fresh] }));
    setNote(fresh.length ? `Added ${fresh.length} group${fresh.length === 1 ? '' : 's'} from your resume. Review, then save.` : 'Every group in your resume is already here.');
  };
  const setRows = (groups: SkillGroupDraft[]) => d.update(() => ({ groups }));
  const row = (i: number, patch: Partial<SkillGroupDraft>) => setRows(replaceAt(rows, i, patch));
  const itemsErr = (i: number) =>
    d.err(`groups.${i}.items`) ?? rows[i].items.map((_, k) => d.err(`groups.${i}.items.${k}`)).find(Boolean);

  return (
    <>
      <ImportBar onClick={fromResume} note={note} />
      {rows.map((r, i) => (
        <section className="panel" key={i}>
          <div className="ed-h">
            <h2>{r.group || 'New group'}</h2>
            <div className="acts">
              <span className="tag">{`${r.items.length} skill${r.items.length === 1 ? '' : 's'}`}</span>
              <Tools index={i} count={rows.length} noun="group" onMove={(to) => setRows(move(rows, i, to))} onRemove={() => setRows(removeAt(rows, i))} />
            </div>
          </div>
          <div className="panel-b">
            <div className="g2">
              <Field label="Group" span max={40} placeholder="e.g. frontend" value={r.group} onChange={(group) => row(i, { group })} hint="Shown on the left, like a man page option." error={d.err(`groups.${i}.group`)} />
              <SkillInput label="Skills" items={r.items} onChange={(items) => row(i, { items })} error={itemsErr(i)} onOwnAdded={setOwn} />
            </div>
          </div>
        </section>
      ))}
      {rows.length === 0 ? (
        <Panel>
          <div className="empty">
            <b>No skills yet</b>
            The SKILLS section is hidden until you add a group.
            {stack.length > 0 ? (
              <AddButton onClick={() => setRows([{ group: 'stack', items: stack.slice(0, 40) }])}>{`Start from my Experience stack (${stack.length})`}</AddButton>
            ) : null}
          </div>
        </Panel>
      ) : null}
      <AddButton onClick={() => setRows([...rows, { group: '', items: [] }])}>Add group</AddButton>
      <div className="own-panel">
        <OwnSkills skills={own} onChange={setOwn} />
      </div>
      <DraftChrome d={d} />
    </>
  );
}

/** The skills added by hand. Adding and removing here is saved at once, apart from the page's Save. */
function OwnSkills({ skills, onChange }: { skills: string[]; onChange: (v: string[]) => void }) {
  const [msg, setMsg] = useState('');
  const [name, setName] = useState('');
  const run = async (job: ReturnType<typeof addOwnSkill> | ReturnType<typeof removeOwnSkill>) => {
    const r = await job.catch(() => null);
    setMsg(r?.ok ? '' : (r?.message ?? 'That did not go through. Check your connection and try again.'));
    if (r?.ok) onChange(r.skills);
    return Boolean(r?.ok);
  };
  return (
    <Panel title="Your own skills" sub="Names you added yourself. Every skill field in the admin finds them. Saved as soon as you add or remove one.">
      {skills.length ? (
        <div className="own">
          {skills.map((s) => (
            <span className="chip" key={s}>
              {s}
              <button type="button" aria-label={`Remove ${s} from your own skills`} onClick={() => void run(removeOwnSkill(s))}>
                <X className="lucide" aria-hidden="true" />
              </button>
            </span>
          ))}
        </div>
      ) : null}
      <form
        className="own-add"
        onSubmit={async (e) => {
          e.preventDefault();
          if (name.trim() && (await run(addOwnSkill(name)))) setName('');
        }}
      >
        <Field label="Add a skill" max={SKILL_MAX} placeholder="e.g. Design Systems" value={name} onChange={setName} error={msg || undefined} hint="Removing one only takes it off this list. Jobs and projects that use it keep it." />
        <button type="submit" className="btn btn-s">
          Add
        </button>
      </form>
    </Panel>
  );
}
