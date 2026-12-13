import Link from 'next/link';
import { RANGES, loadAnalytics, type Range } from '@/lib/admin/analytics';
import { unreadCount } from '@/lib/admin/load';
import { getCommands, getExperience, getProjects, getResults, getSiteSettings } from '@/lib/data';
import { Visitors } from './Visitors';

/** Dashboard: visitors (real page views only), messages, and what's on the site. */
export default async function Dashboard({
  searchParams,
}: {
  searchParams: Promise<{ range?: string }>;
}) {
  const asked = Number((await searchParams).range);
  const range: Range = (RANGES as readonly number[]).includes(asked) ? (asked as Range) : 30;
  const [projects, jobs, results, commands, unread, analytics, settings] = await Promise.all([
    getProjects({ includeArchived: true }),
    getExperience(),
    getResults({ visibleOnly: false }),
    getCommands(),
    unreadCount(),
    loadAnalytics(range),
    getSiteSettings(),
  ]);
  const featured = projects.filter((p) => p.featured && !p.archived).length;
  const stats = [
    { k: 'Projects', v: projects.length, sub: `${featured} on the homepage` },
    { k: 'Jobs', v: jobs.length },
    { k: 'Results', v: results.filter((r) => r.visible).length },
    { k: 'Terminal commands', v: commands.length },
  ];
  return (
    <>
      <div className="ph">
        <h1>Dashboard</h1>
        <p>Visitors, messages and what&apos;s on the site right now.</p>
      </div>
      <div className="stats">
        {stats.map((s) => (
          <div key={s.k}>
            <div className="k">{s.k}</div>
            <div className="v">{s.v}</div>
            {s.sub ? <div className="k">{s.sub}</div> : null}
          </div>
        ))}
      </div>
      <section className="panel">
        <div className="panel-b msg-sum">
          <span>
            <b>{unread}</b> unread {unread === 1 ? 'message' : 'messages'}
          </span>
          <Link className="btn btn-s" href="/admin/messages">
            Open messages
          </Link>
        </div>
      </section>
      <Visitors a={analytics} enabled={settings.analyticsEnabled} />
    </>
  );
}
