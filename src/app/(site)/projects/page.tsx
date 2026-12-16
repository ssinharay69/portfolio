import type { Metadata } from 'next';
import { SectionLink } from '../_site/SectionLink';
import { getProjects, getSiteSettings } from '@/lib/data';
import { ManHead, StatusBar } from '../_site/Chrome';
import { ProjectList } from '../_site/ProjectList';
import { Typed } from '../_site/Typed';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  const title = `projects — ${s.brand}`;
  const description = `Every project by ${s.name}: work, side and college.`;
  return {
    title: { absolute: title },
    description,
    alternates: { canonical: '/projects' },
    openGraph: { title, description, url: '/projects' },
  };
}

/** Every non-archived project, filterable by kind. */
export default async function ProjectsPage() {
  const [settings, projects] = await Promise.all([getSiteSettings(), getProjects()]);
  return (
    <>
      <ManHead section="PROJECTS(1)" />
      <main className="band plain">
        <div>
          <SectionLink className="back" section="examples">
            cd ..
          </SectionLink>
          <h1 className="page-title">
            <Typed kind="cmd" text="projects" />
          </h1>
          <ProjectList projects={projects} withFilters wide />
        </div>
      </main>
      <StatusBar settings={settings} />
    </>
  );
}
