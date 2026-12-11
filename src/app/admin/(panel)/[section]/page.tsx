import { notFound } from 'next/navigation';
import { Hammer } from 'lucide-react';
import { SECTIONS, sectionBySlug } from '../../sections';

export function generateStaticParams() {
  // sections with an editor have their own route; this page covers the ones still to come
  return SECTIONS.filter((s) => s.slug && s.phase > 7).map((s) => ({ section: s.slug }));
}

/** Placeholder for each section until its editor is built (the phase is named honestly). */
export default async function SectionPage({ params }: { params: Promise<{ section: string }> }) {
  const { section } = await params;
  const s = sectionBySlug(section);
  if (!s || !s.slug) notFound();
  return (
    <>
      <div className="ph">
        <h1>{s.label}</h1>
        <p>{s.intro}</p>
      </div>
      <section className="panel">
        <div className="panel-b empty">
          <div className="ic">
            <Hammer className="lucide" aria-hidden="true" />
          </div>
          <b>Not editable yet</b>
          This editor is built in Phase {s.phase}. The site already reads this content from the database.
        </div>
      </section>
    </>
  );
}
