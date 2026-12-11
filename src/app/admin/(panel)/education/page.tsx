import { loadEducation } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { EducationEditor } from './EducationEditor';

export default async function Page() {
  const initial = await loadEducation();
  return (
    <>
      <PageHead slug="education" />
      <EducationEditor initial={initial} />
    </>
  );
}
