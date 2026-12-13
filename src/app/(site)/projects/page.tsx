import type { Metadata } from 'next';
import Link from 'next/link';
import { getProjects, getSiteSettings } from '@/lib/data';
import { ManFoot, ManHead, StatusBar } from '../_site/Chrome';
import { ProjectList } from '../_site/ProjectList';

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
      <ManHead section="PROJECTS(1)" right={`${settings.brand} Manual`} />
      <main className="band plain">
        <div>
          <Link className="back" href="/#examples">
            cd ..
          </Link>
          <h1 className="page-title">projects</h1>
          <ProjectList projects={projects} withFilters wide />
        </div>
        <ManFoot settings={settings} page="PROJECTS(1)" />
      </main>
      <StatusBar settings={settings} />
    </>
  );
}
