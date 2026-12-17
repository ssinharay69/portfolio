'use client';
import { saveSkills } from '@/lib/admin/actions';
import { SKILL_MAX, skillsSchema, type SkillGroupDraft, type SkillsDraft } from '@/lib/admin/schemas';
import { AddButton, ChipInput, DraftChrome, Field, Panel, Tools } from '../_ui/controls';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

/** stack: every unique tech from Experience, offered as a starting point while the list is empty. */
export function SkillsEditor({ initial, stack }: { initial: SkillsDraft; stack: string[] }) {
  const d = useDraft(initial, skillsSchema, saveSkills);
  const rows = d.draft.groups;
  const setRows = (groups: SkillGroupDraft[]) => d.update(() => ({ groups }));
  const row = (i: number, patch: Partial<SkillGroupDraft>) => setRows(replaceAt(rows, i, patch));
  const itemsErr = (i: number) =>
    d.err(`groups.${i}.items`) ?? rows[i].items.map((_, k) => d.err(`groups.${i}.items.${k}`)).find(Boolean);

  return (
    <>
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
              <ChipInput label="Skills" items={r.items} max={SKILL_MAX} onChange={(items) => row(i, { items })} error={itemsErr(i)} />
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
      <DraftChrome d={d} />
    </>
  );
}
