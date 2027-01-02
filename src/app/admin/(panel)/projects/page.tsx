import { loadProjects } from '@/lib/admin/load';
import { PageHead } from '../_ui/PageHead';
import { ProjectsEditor } from './ProjectsEditor';

export default async function Page() {
  const initial = await loadProjects();
  return (
    <>
      <PageHead slug="projects" />
      <ProjectsEditor initial={initial} />
    </>
  );
}
