'use client';
import { saveEducation } from '@/lib/admin/actions';
import { educationSchema, type DegreeDraft, type EducationDraft } from '@/lib/admin/schemas';
import { AddButton, DraftChrome, Field, NumberField, Panel, Tools } from '../_ui/controls';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

const blank = (): DegreeDraft => ({ institution: '', startYear: new Date().getFullYear(), endYear: null, degree: '', note: '' });

export function EducationEditor({ initial }: { initial: EducationDraft }) {
  const d = useDraft(initial, educationSchema, saveEducation);
  const rows = d.draft.degrees;
  const setRows = (degrees: DegreeDraft[]) => d.update(() => ({ degrees }));
  const row = (i: number, patch: Partial<DegreeDraft>) => setRows(replaceAt(rows, i, patch));
  const e = (i: number, k: string) => d.err(`degrees.${i}.${k}`);

  return (
    <>
      {rows.map((r, i) => (
        <section className="panel" key={i}>
          <div className="ed-h">
            <h2>{r.institution || 'New degree'}</h2>
            <div className="acts">
              <Tools index={i} count={rows.length} noun="degree" onMove={(to) => setRows(move(rows, i, to))} onRemove={() => setRows(removeAt(rows, i))} />
            </div>
          </div>
          <div className="panel-b">
            <div className="g2">
              <Field label="Institution" span value={r.institution} onChange={(institution) => row(i, { institution })} error={e(i, 'institution')} />
              <NumberField label="From (year)" value={r.startYear} onChange={(v) => row(i, { startYear: v ?? NaN })} error={e(i, 'startYear')} />
              <NumberField label="To (year)" value={r.endYear} onChange={(endYear) => row(i, { endYear })} hint="Leave empty if still studying." error={e(i, 'endYear')} />
              <Field label="Degree and field" span value={r.degree} onChange={(degree) => row(i, { degree })} error={e(i, 'degree')} />
              <Field label="Note" span area rows={2} max={160} value={r.note} onChange={(note) => row(i, { note })} hint="One line, e.g. what you organised or won." error={e(i, 'note')} />
            </div>
          </div>
        </section>
      ))}
      {rows.length === 0 ? (
        <Panel>
          <div className="empty">
            <b>No education yet</b>
            The EDUCATION section is hidden until you add one.
          </div>
        </Panel>
      ) : null}
      <AddButton onClick={() => setRows([...rows, blank()])}>Add degree</AddButton>
      <DraftChrome d={d} />
    </>
  );
}
