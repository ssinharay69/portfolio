import type { Metadata } from 'next';
import Link from 'next/link';
import { getCommands, getEducation, getExperience, getProjects, getResults, getSiteSettings, getSkills } from '@/lib/data';
import { ManHead, SignOff, StatusBar } from './_site/Chrome';
import { CharField } from './_site/CharField';
import { HeroCanvas } from './_site/HeroCanvas';
import { HeroFlags, type Flag } from './_site/HeroFlags';
import { ProjectList } from './_site/ProjectList';
import type { TerminalCommand } from '@/lib/data/types';
import { Description, Education, History, Skills } from './_site/Sections';
import { Terminal } from './_site/Terminal';
import { Typed } from './_site/Typed';
import { mailto } from './_site/format';

export async function generateMetadata(): Promise<Metadata> {
  const s = await getSiteSettings();
  const title = s.seoTitle || `${s.brand} — ${s.name}`;
  return {
    title: { absolute: title },
    description: s.seoDescription,
    alternates: { canonical: '/' },
    openGraph: { title, description: s.seoDescription, url: '/' },
  };
}

/** Older databases still hold the retired `projects` built-in; swap it for `skills` until the admin saves. */
function withSkills(commands: TerminalCommand[]): TerminalCommand[] {
  const rest = commands.filter((c) => !(c.builtIn && c.name === 'projects'));
  if (rest.some((c) => c.name === 'skills')) return rest;
  const at = commands.findIndex((c) => c.builtIn && c.name === 'projects');
  const skills: TerminalCommand = { id: 'skills', name: 'skills', help: 'what I work with', output: '', builtIn: true, showButton: true, hidden: false };
  return at < 0 ? [...rest, skills] : [...commands.slice(0, at), skills, ...commands.slice(at + 1)];
}

/** The homepage, laid out like a man page. Everything on it comes from the database. */
export default async function Home() {
  const [settings, results, jobs, skills, degrees, featured, all, commands] = await Promise.all([
    getSiteSettings(),
    getResults(),
    getExperience(),
    getSkills(),
    getEducation(),
    getProjects({ featured: true }),
    getProjects(),
    getCommands(),
  ]);
  const [first = '', ...rest] = settings.name.split(' ');
  const flags: Flag[] = [
    { label: '--hire', href: mailto(settings.email, settings.hireSubject), desc: 'email me about a full-time role' },
    { label: '--freelance', href: mailto(settings.email, settings.freelanceSubject), desc: 'email me about a freelance project' },
    { label: '--say-hi', href: '#know-more', desc: 'opens the terminal with my contact details', cmd: 'contact' },
  ];

  return (
    <>
      <ManHead section="DEVFOLIO(1)" />

      <section className="stage" aria-label="Introduction">
        <CharField />
        <HeroCanvas label={`A rotating 3D ${settings.brand} mark, the characters less-than, slash, greater-than, drawn in ASCII. With a mouse, move the cursor to light it.`} />
        <div className="over">
          <div className="who">
            <h1 className="name" aria-label={settings.name}>
              {first}
              {rest.length ? <br /> : null}
              {rest.join(' ')}
            </h1>
            <HeroFlags cmdName={first.toLowerCase()} flags={flags} idle={settings.heroLine} />
          </div>
          <p className="hint" aria-hidden="true">
            move the cursor through the dots
          </p>
        </div>
      </section>

      <main className="band">
        <Description settings={settings} results={results} />
        <History jobs={jobs} hasResume={settings.hasResume} />
        <Skills groups={skills} />
        <Education degrees={degrees} />

        {featured.length > 0 ? (
          <>
            <h2 id="examples">
              <Typed kind="cmd" text="EXAMPLES" />
            </h2>
            <div className="ind">
              <ProjectList projects={featured} />
              <p className="ls-all">
                <Link href="/projects">
                  <Typed text={`all projects (${all.length})`} />
                </Link>
              </p>
            </div>
          </>
        ) : null}

        <h2 id="know-more">
          <Typed kind="cmd" text="KNOW MORE" />
        </h2>
        <div className="ind">
          <Terminal email={settings.email} socials={settings.socials} commands={withSkills(commands)} skills={skills} hasResume={settings.hasResume} />
        </div>

        <SignOff settings={settings} />
      </main>

      <StatusBar settings={settings} />
    </>
  );
}
