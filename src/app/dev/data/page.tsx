import { notFound } from 'next/navigation';
import '@/styles/tokens.css';
import { siteMono } from '@/lib/fonts';
import { getSiteSettings, getResults, getExperience, getEducation, getProjects, getCommands } from '@/lib/data';

/**
 * Phase 2 check page: shows what the data layer returns from the database.
 * Development only (404 in production). Read on every request, no caching.
 */
export const dynamic = 'force-dynamic';

export default async function DataCheckPage() {
  if (process.env.NODE_ENV === 'production') notFound();

  const [settings, results, jobs, degrees, featured, allProjects, commands] = await Promise.all([
    getSiteSettings(),
    getResults(),
    getExperience(),
    getEducation(),
    getProjects({ featured: true }),
    getProjects(),
    getCommands(),
  ]);

  const box = { border: '1px solid var(--df-line)', padding: 16, margin: '16px 0', overflowX: 'auto' as const };

  return (
    <main
      className={siteMono.variable}
      style={{ fontFamily: 'var(--font-site)', fontVariationSettings: '"wdth" var(--df-wdth-text)', background: 'var(--df-bg)', color: 'var(--df-text-2)', minHeight: '100vh', padding: 24, fontSize: 13, lineHeight: 1.6 }}
    >
      <h1 style={{ color: 'var(--df-text)', fontVariationSettings: '"wdth" var(--df-wdth-display)', fontWeight: 800, fontSize: 32, margin: 0 }}>data check</h1>
      <p style={{ color: 'var(--df-blue-light)' }}>
        settings 1 · results {results.length} · experience {jobs.length} · education {degrees.length} · projects {allProjects.length} ({featured.length} featured) · commands {commands.length}
      </p>
      <section style={box}><b style={{ color: 'var(--df-green)' }}>settings</b><pre>{JSON.stringify(settings, null, 2)}</pre></section>
      <section style={box}><b style={{ color: 'var(--df-green)' }}>results</b><pre>{JSON.stringify(results, null, 2)}</pre></section>
      <section style={box}><b style={{ color: 'var(--df-green)' }}>experience</b><pre>{JSON.stringify(jobs, null, 2)}</pre></section>
      <section style={box}><b style={{ color: 'var(--df-green)' }}>featured projects</b><pre>{JSON.stringify(featured, null, 2)}</pre></section>
      <section style={box}><b style={{ color: 'var(--df-green)' }}>education + commands</b><pre>{JSON.stringify({ degrees, commands }, null, 2)}</pre></section>
    </main>
  );
}
