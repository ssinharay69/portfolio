import Link from 'next/link';
import { BarChart3 } from 'lucide-react';
import { RANGES, type Analytics } from '@/lib/admin/analytics';

const fmt = new Intl.NumberFormat('en-IN');
const shortDay = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });

function change(now: number, before: number) {
  if (before === 0) return now === 0 ? 'no change' : 'new this period';
  const pct = Math.round(((now - before) / before) * 100);
  return `${pct >= 0 ? '+' : ''}${pct}% vs previous ${pct === 0 ? '' : 'period'}`.trim();
}

/** Ranked list with a thin bar behind each row (one hue: it shows magnitude, not identity). */
function TopList({
  title,
  rows,
  total,
  label,
}: {
  title: string;
  rows: Analytics['pages'];
  total: number;
  label?: (k: string) => string;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="top">
      <h3>{title}</h3>
      {rows.length ? (
        <ol>
          {rows.map((r) => (
            <li
              key={r.key}
              title={`${fmt.format(r.n)} views · ${Math.round((r.n / total) * 100)}%`}
            >
              <span className="bar" style={{ width: `${(r.n / max) * 100}%` }} aria-hidden="true" />
              <span className="name">{label ? label(r.key) : r.key}</span>
              <span className="n">{fmt.format(r.n)}</span>
            </li>
          ))}
        </ol>
      ) : (
        <p className="hint">Nothing yet.</p>
      )}
    </div>
  );
}

export function Visitors({ a, enabled }: { a: Analytics; enabled: boolean }) {
  const max = Math.max(1, ...a.days.map((d) => d.n));
  const peak = a.days.reduce((m, d) => (d.n > m.n ? d : m), a.days[0]);
  const mid = a.days[Math.floor(a.days.length / 2)];

  return (
    <section className="panel">
      <div className="panel-h vis-h">
        <div>
          <h2>Visitors</h2>
          <p>
            {`Page views in the last ${a.range} days. No cookies or IP addresses; your own visits while signed in aren't counted.`}
          </p>
        </div>
        <nav className="seg" aria-label="Date range">
          {RANGES.map((r) => (
            <Link
              key={r}
              href={`/admin?range=${r}`}
              aria-pressed={a.range === r}
              aria-current={a.range === r ? 'page' : undefined}
              scroll={false}
            >
              {r} days
            </Link>
          ))}
        </nav>
      </div>
      {!enabled ? (
        <p className="hint" style={{ padding: '10px 20px 0' }}>
          Counting is switched off in Settings, so no new visits are recorded.
        </p>
      ) : null}

      {a.total === 0 ? (
        <div className="panel-b empty">
          <div className="ic">
            <BarChart3 className="lucide" aria-hidden="true" />
          </div>
          <b>No visits in the last {a.range} days</b>
          Page views appear here as people open the site.
        </div>
      ) : (
        <div className="panel-b">
          <div className="vis-stats">
            <div>
              <div className="k">Page views</div>
              <div className="v">{fmt.format(a.total)}</div>
              <div className="k">{change(a.total, a.previous)}</div>
            </div>
            <div>
              <div className="k">Busiest day</div>
              <div className="v">{fmt.format(peak.n)}</div>
              <div className="k">{shortDay(peak.key)}</div>
            </div>
            <div>
              <div className="k">Per day</div>
              <div className="v">{(a.total / a.range).toFixed(1)}</div>
              <div className="k">average</div>
            </div>
          </div>

          <figure className="daychart">
            <figcaption>Page views per day</figcaption>
            <div className="plot">
              <span className="ymax" aria-hidden="true">
                {fmt.format(max)}
              </span>
              <div className={`cols${a.range > 30 ? 'dense' : ''}`}>
                {a.days.map((d) => (
                  <div
                    className="col"
                    key={d.key}
                    tabIndex={0}
                    aria-label={`${shortDay(d.key)}: ${d.n} views`}
                  >
                    {d.n > 0 ? (
                      <span className="bar" style={{ height: `${(d.n / max) * 100}%` }} />
                    ) : null}
                    <span className="tip" aria-hidden="true">
                      <b>{fmt.format(d.n)}</b> {d.n === 1 ? 'view' : 'views'} · {shortDay(d.key)}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="xaxis" aria-hidden="true">
              <span>{shortDay(a.days[0].key)}</span>
              <span>{shortDay(mid.key)}</span>
              <span>{shortDay(a.days[a.days.length - 1].key)}</span>
            </div>
            <details className="as-table">
              <summary>Show as a table</summary>
              <table>
                <thead>
                  <tr>
                    <th scope="col">Day</th>
                    <th scope="col">Views</th>
                  </tr>
                </thead>
                <tbody>
                  {a.days.map((d) => (
                    <tr key={d.key}>
                      <td>{shortDay(d.key)}</td>
                      <td>{d.n}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </details>
          </figure>

          <div className="tops">
            <TopList title="Top pages" rows={a.pages} total={a.total} />
            <TopList
              title="Where visitors came from"
              rows={a.referrers}
              total={a.total}
              label={(k) => k || 'direct / unknown'}
            />
            <TopList title="Devices" rows={a.devices} total={a.total} />
          </div>
        </div>
      )}
    </section>
  );
}
