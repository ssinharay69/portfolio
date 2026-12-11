'use client';
import { saveAbout } from '@/lib/admin/actions';
import { aboutSchema, type AboutDraft, type ResultDraft } from '@/lib/admin/schemas';
import { AddButton, DraftChrome, Field, NumberField, Panel, Switch, Tools } from '../_ui/controls';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

const blank: ResultDraft = { value: '', was: '', caption: '', countFrom: null, countTo: null, visible: true };

export function AboutEditor({ initial }: { initial: AboutDraft }) {
  const d = useDraft(initial, aboutSchema, saveAbout);
  const rows = d.draft.results;
  const setRows = (results: ResultDraft[]) => d.update((x) => ({ ...x, results }));
  const row = (i: number, patch: Partial<ResultDraft>) => setRows(replaceAt(rows, i, patch));
  const e = (i: number, k: string) => d.err(`results.${i}.${k}`);

  return (
    <>
      <Panel title="Description" sub="One or two short paragraphs. Line breaks are kept.">
        <Field label="Text" area rows={5} max={1000} value={d.draft.description} onChange={(description) => d.update((x) => ({ ...x, description }))} error={d.err('description')} />
      </Panel>

      <Panel
        title="Results"
        sub="“Was” appears struck through under the value. Count from and to are the numbers the animation counts between; leave both empty and the value just appears."
      >
        <div className="items">
          {rows.map((r, i) => (
            <div className={`item${r.visible ? '' : ' off'}`} key={i}>
              <div className="body">
                <div className="g4">
                  <Field label="Value" placeholder="602ms" value={r.value} onChange={(value) => row(i, { value })} error={e(i, 'value')} />
                  <Field label="Was (optional)" placeholder="1.88s" value={r.was} onChange={(was) => row(i, { was })} error={e(i, 'was')} />
                  <NumberField label="Count from" placeholder="1880" value={r.countFrom} onChange={(countFrom) => row(i, { countFrom })} error={e(i, 'countFrom')} />
                  <NumberField label="Count to" placeholder="602" value={r.countTo} onChange={(countTo) => row(i, { countTo })} error={e(i, 'countTo')} />
                </div>
                <Field label="Caption" placeholder="What changed, and where" max={160} value={r.caption} onChange={(caption) => row(i, { caption })} error={e(i, 'caption')} />
                <Switch label="Show on the site" checked={r.visible} onChange={(visible) => row(i, { visible })} />
              </div>
              <Tools index={i} count={rows.length} noun="result" onMove={(to) => setRows(move(rows, i, to))} onRemove={() => setRows(removeAt(rows, i))} />
            </div>
          ))}
        </div>
        <AddButton onClick={() => setRows([...rows, { ...blank }])}>Add result</AddButton>
      </Panel>

      <DraftChrome d={d} />
    </>
  );
}
