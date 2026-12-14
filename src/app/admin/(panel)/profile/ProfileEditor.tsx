'use client';
import { saveProfile } from '@/lib/admin/actions';
import { formatPlace, profileSchema, type ProfileDraft } from '@/lib/admin/schemas';
import { LocationPicker } from './LocationPicker';
import { AddButton, DraftChrome, Field, Panel, Tools } from '../_ui/controls';
import { move, removeAt, replaceAt, useDraft } from '../_ui/useDraft';

export function ProfileEditor({ initial }: { initial: ProfileDraft }) {
  const d = useDraft(initial, profileSchema, saveProfile);
  const s = d.draft;
  const set = (patch: Partial<ProfileDraft>) => d.update((x) => ({ ...x, ...patch }));
  const links = s.socials;

  return (
    <>
      <Panel title="Hero" sub="The top of the homepage.">
        <div className="g2">
          <Field label="Name" value={s.name} onChange={(name) => set({ name })} hint="Shown lowercase on two lines." error={d.err('name')} />
          <Field label="Hero line" value={s.heroLine} onChange={(heroLine) => set({ heroLine })} max={120} hint="The line under --hire / --freelance / --say-hi." error={d.err('heroLine')} />
        </div>
      </Panel>

      <Panel title="Contact" sub="Used by the hero links and the terminal.">
        <div className="g2">
          <Field label="Email" type="email" span value={s.email} onChange={(email) => set({ email })} error={d.err('email')} />
          <Field label="Hire email subject" value={s.hireSubject} onChange={(hireSubject) => set({ hireSubject })} hint="When someone clicks --hire." error={d.err('hireSubject')} />
          <Field label="Freelance email subject" value={s.freelanceSubject} onChange={(freelanceSubject) => set({ freelanceSubject })} hint="When someone clicks --freelance." error={d.err('freelanceSubject')} />
        </div>
        <div className="lbl" style={{ margin: '20px 0 8px' }}>
          Social links
        </div>
        <div className="items">
          {links.map((l, i) => (
            <div className="item" key={i}>
              <div className="body link">
                <div className="f">
                  <input aria-label={`Link ${i + 1} label`} placeholder="Label" value={l.label} aria-invalid={d.err(`socials.${i}.label`) ? true : undefined} onChange={(e) => set({ socials: replaceAt(links, i, { label: e.target.value }) })} />
                  {d.err(`socials.${i}.label`) ? <span className="f-err">{d.err(`socials.${i}.label`)}</span> : null}
                </div>
                <div className="f">
                  <input type="url" aria-label={`Link ${i + 1} URL`} placeholder="https://" value={l.url} aria-invalid={d.err(`socials.${i}.url`) ? true : undefined} onChange={(e) => set({ socials: replaceAt(links, i, { url: e.target.value }) })} />
                  {d.err(`socials.${i}.url`) ? <span className="f-err">{d.err(`socials.${i}.url`)}</span> : null}
                </div>
              </div>
              <Tools index={i} count={links.length} noun="link" onMove={(to) => set({ socials: move(links, i, to) })} onRemove={() => set({ socials: removeAt(links, i) })} />
            </div>
          ))}
        </div>
        <AddButton onClick={() => set({ socials: [...links, { label: '', url: '' }] })}>Add link</AddButton>
      </Panel>

      <Panel title="Brand and footer">
        <div className="g2">
          <Field label="Brand" value={s.brand} onChange={(brand) => set({ brand })} hint="The <Devfolio /> mark in the header." error={d.err('brand')} />
          <LocationPicker place={s.place} location={s.location} onPick={(place) => set({ place, location: formatPlace(place), timeZone: s.timeZone || Intl.DateTimeFormat().resolvedOptions().timeZone })} />
          <Field label="Footer line" value={s.footerLine} onChange={(footerLine) => set({ footerLine })} max={80} hint="Shown as “// …” above “$ mail you”. Empty hides it." error={d.err('footerLine')} />
          <Field label="Time zone" value={s.timeZone} onChange={(timeZone) => set({ timeZone })} hint="For the local time in the footer, e.g. Asia/Kolkata. Filled in from this device when you use your location. Empty hides it." error={d.err('timeZone')} />
        </div>
      </Panel>

      <Panel title="Search and link previews" sub="What Google and link previews show.">
        <div className="g2">
          <Field label="Page title" span max={70} value={s.seoTitle} onChange={(seoTitle) => set({ seoTitle })} hint="Empty uses “Brand — Name”." error={d.err('seoTitle')} />
          <Field label="Description" span area rows={2} max={160} value={s.seoDescription} onChange={(seoDescription) => set({ seoDescription })} error={d.err('seoDescription')} />
        </div>
      </Panel>

      <DraftChrome d={d} />
    </>
  );
}
