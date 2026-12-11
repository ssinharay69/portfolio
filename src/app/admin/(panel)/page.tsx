import { BarChart3 } from 'lucide-react';
import Link from 'next/link';
import { unreadCount } from '@/lib/admin/load';
import { getCommands, getExperience, getProjects, getResults } from '@/lib/data';

/** Dashboard: real counts of what's on the site. Visitor analytics arrive in Phase 9. */
export default async function Dashboard() {
  const [projects, jobs, results, commands, unread] = await Promise.all([
    getProjects({ includeArchived: true }),
    getExperience(),
    getResults({ visibleOnly: false }),
    getCommands(),
    unreadCount(),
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
        <p>What&apos;s on the site right now.</p>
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
      <section className="panel">
        <div className="panel-h">
          <h2>Visitors</h2>
          <p>Page views, top pages and where visitors come from.</p>
        </div>
        <div className="panel-b empty">
          <div className="ic">
            <BarChart3 className="lucide" aria-hidden="true" />
          </div>
          <b>No visitor data yet</b>
          Analytics start counting once Phase 9 is built.
        </div>
      </section>
    </>
  );
}
