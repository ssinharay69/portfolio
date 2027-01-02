import { sectionBySlug } from '../../sections';

/** Title and one-line intro for an admin screen, from the shared sections list. */
export function PageHead({ slug }: { slug: string }) {
  const s = sectionBySlug(slug);
  return (
    <div className="ph">
      <h1>{s?.label}</h1>
      <p>{s?.intro}</p>
    </div>
  );
}
