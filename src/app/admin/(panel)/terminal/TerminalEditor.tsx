'use client';
import { useState } from 'react';
import { Lock } from 'lucide-react';
import { saveCommands } from '@/lib/admin/actions';
import { commandsSchema, type CommandDraft, type CommandsDraft } from '@/lib/admin/schemas';
import { DraftChrome, Field, Split, Switch, Tools } from '../_ui/controls';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

/** What each built-in does; its behaviour lives in code, so only help text and button are editable. */
const BUILT_IN_NOTE: Record<string, string> = {
  help: 'Lists every visible command with its help text.',
  clear: 'Clears the terminal.',
  email: 'Copies your email address (from Profile) to the clipboard.',
  resume: 'Links the resume PDF. Uploading arrives with Settings in Phase 7; until then it says the resume isn’t uploaded.',
  projects: 'Lists the featured projects from Projects.',
  message: 'Asks for a name, email and message. Saving to Messages arrives in Phase 6; until then it points visitors to your email.',
};
const blank: CommandDraft = { name: '', help: '', output: '', builtIn: false, showButton: false, hidden: false };

export function TerminalEditor({ initial }: { initial: CommandsDraft }) {
  const d = useDraft(initial, commandsSchema, saveCommands);
  const [sel, setSel] = useState(0);
  const all = d.draft.commands;
  const setAll = (commands: CommandDraft[]) => d.update(() => ({ commands }));
  const c = all[sel];
  const set = (patch: Partial<CommandDraft>) => setAll(replaceAt(all, sel, patch));
  const e = (k: string) => d.err(`commands.${sel}.${k}`);

  return (
    <>
      <Split
        items={all}
        selected={sel}
        onSelect={setSel}
        title={(x) => x.name}
        sub={(x) => x.help || 'No help text'}
        tags={(x) => (
          <>
            {x.builtIn ? <span className="tag">Built in</span> : <span className="tag g">Custom</span>}
            {x.hidden ? <span className="tag">Hidden</span> : null}
            {x.showButton ? <span className="tag b">Button</span> : null}
          </>
        )}
        bad={(i) => Object.keys(d.errors).some((k) => k.startsWith(`commands.${i}.`))}
        addLabel="Add"
        onAdd={() => {
          setAll([{ ...blank }, ...all]);
          setSel(0);
        }}
        header={
          c ? (
            c.builtIn ? (
              <Tools
                index={sel}
                count={all.length}
                noun="command"
                onMove={(to) => {
                  setAll(move(all, sel, to));
                  setSel(to);
                }}
                onRemove={() => alert('Built-in commands can’t be removed. Turn off “Show as a button” to make it less prominent.')}
              />
            ) : (
              <Tools
                index={sel}
                count={all.length}
                noun="command"
                onMove={(to) => {
                  setAll(move(all, sel, to));
                  setSel(to);
                }}
                onRemove={() => {
                  setAll(removeAt(all, sel));
                  setSel(Math.max(0, Math.min(sel, all.length - 2)));
                }}
              />
            )
          ) : null
        }
      >
        {c ? (
          <>
            {c.builtIn ? (
              <div className="note" style={{ marginBottom: 16 }}>
                <Lock className="lucide" aria-hidden="true" />
                {BUILT_IN_NOTE[c.name] ?? 'Built-in command.'} Its name and behaviour are fixed.
              </div>
            ) : null}
            <div className="g2">
              {c.builtIn ? (
                <div className="f">
                  <span className="lbl">Command</span>
                  <span className="ro">{c.name}</span>
                </div>
              ) : (
                <Field label="Command" value={c.name} onChange={(name) => set({ name: name.toLowerCase() })} hint="One lowercase word, what visitors type." error={e('name')} />
              )}
              <Field label="Help text" max={60} value={c.help} onChange={(help) => set({ help })} hint="Shown when visitors type help." error={e('help')} />
              {c.builtIn ? null : (
                <Field
                  label="Output"
                  span
                  area
                  rows={6}
                  value={c.output}
                  onChange={(output) => set({ output })}
                  hint="What it prints, line by line. [label](https://…) becomes a link; `backticks` look like code."
                  error={e('output')}
                />
              )}
            </div>
            <div className="g2" style={{ marginTop: 20 }}>
              <Switch label="Show as a button" hint="Adds it to the clickable row under the prompt." checked={c.showButton} onChange={(showButton) => set({ showButton })} />
              {c.builtIn ? null : <Switch label="Hide from help" hint="For easter eggs: it still works when typed." checked={c.hidden} onChange={(hidden) => set({ hidden })} />}
            </div>
          </>
        ) : null}
      </Split>
      <DraftChrome d={d} />
    </>
  );
}
