import { loadExperience } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { ExperienceEditor } from './ExperienceEditor';

export default async function Page() {
  const initial = await loadExperience();
  return (
    <>
      <PageHead slug="experience" />
      <ExperienceEditor initial={initial} />
    </>
  );
}
