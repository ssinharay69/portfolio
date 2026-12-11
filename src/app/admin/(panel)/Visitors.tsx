import Link from 'next/link';
import { BarChart3, Monitor, Smartphone, Tablet } from 'lucide-react';
import { RANGES, type Analytics } from '@/lib/admin/analytics';
import { cx } from '@/lib/cx';

const fmt = new Intl.NumberFormat('en-IN');
const shortDay = (key: string) =>
  new Date(`${key}T12:00:00Z`).toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC',
  });
const pct = (n: number, total: number) => `${Math.round((n / Math.max(1, total)) * 100)}%`;

/** "+40% vs previous 30 days", or a plain sentence when there's nothing to compare with. */
function change(now: number, before: number, range: number) {
  if (before === 0) return { text: `none in the ${range} days before`, tone: '' };
  const p = Math.round(((now - before) / before) * 100);
  return {
    text: `${p > 0 ? '+' : ''}${p}% vs previous ${range} days`,
    tone: p > 0 ? 'up' : p < 0 ? 'down' : '',
  };
}

const DEVICE_ICONS = { desktop: Monitor, phone: Smartphone, tablet: Tablet } as const;

/** Ranked list: label, count and share, with a thin bar under each row (one hue = magnitude). */
function TopList({
  title,
  rows,
  total,
  label,
  icon,
}: {
  title: string;
  rows: Analytics['pages'];
  total: number;
  label?: (k: string) => string;
  icon?: (k: string) => React.ReactNode;
}) {
  const max = Math.max(1, ...rows.map((r) => r.n));
  return (
    <div className="toplist">
      <h3>{title}</h3>
      {rows.length ? (
        <ol>
          {rows.map((r) => (
            <li key={r.key}>
              <div className="row">
                <span className="name">
                  {icon?.(r.key)}
                  {label ? label(r.key) : r.key}
                </span>
                <span className="n">
                  {fmt.format(r.n)}
                  <span className="share">{pct(r.n, total)}</span>
                </span>
              </div>
              <span className="track" aria-hidden="true">
                <span className="fill" style={{ width: `${(r.n / max) * 100}%` }} />
              </span>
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
  const today = a.days[a.days.length - 1];
  const delta = change(a.total, a.previous, a.range);
  const ticks = [0, Math.floor((a.days.length - 1) / 2), a.days.length - 1];

  return (
    <section className="panel visitors">
      <div className="panel-h vis-h">
        <div>
          <h2>Visitors</h2>
          <p>{`Real page views only. No cookies or IP addresses; your own visits while signed in aren't counted.`}</p>
        </div>
        <nav className="seg" aria-label="Date range">
          {RANGES.map((r) => (
            <Link key={r} href={`/admin?range=${r}`} aria-pressed={a.range === r} scroll={false}>
              {`${r} days`}
            </Link>
          ))}
        </nav>
      </div>
      {!enabled ? (
        <p className="hint vis-off">
          Counting is switched off in Settings, so no new visits are recorded.
        </p>
      ) : null}

      {a.total === 0 ? (
        <div className="panel-b empty">
          <div className="ic">
            <BarChart3 className="lucide" aria-hidden="true" />
          </div>
          <b>{`No visits in the last ${a.range} days`}</b>
          Page views appear here as people open the site.
        </div>
      ) : (
        <div className="panel-b">
          <div className="vis-stats">
            <div>
              <div className="k">Page views</div>
              <div className="v">{fmt.format(a.total)}</div>
              <div className={cx('d', delta.tone)}>{delta.text}</div>
            </div>
            <div>
              <div className="k">Today</div>
              <div className="v">{fmt.format(today.n)}</div>
              <div className="d">{shortDay(today.key)}</div>
            </div>
            <div>
              <div className="k">Busiest day</div>
              <div className="v">{fmt.format(peak.n)}</div>
              <div className="d">{shortDay(peak.key)}</div>
            </div>
            <div>
              <div className="k">Daily average</div>
              <div className="v">{(a.total / a.range).toFixed(1)}</div>
              <div className="d">{`over ${a.range} days`}</div>
            </div>
          </div>

          <figure className="daychart">
            <figcaption>Page views per day</figcaption>
            <div className="plot">
              <div className="grid" aria-hidden="true">
                <span data-v={fmt.format(max)} />
                <span data-v={max % 2 === 0 ? fmt.format(max / 2) : ''} />
                <span data-v="0" />
              </div>
              <div className={cx('cols', a.range > 30 && 'dense')}>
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
                      <b>{fmt.format(d.n)}</b>
                      {` ${d.n === 1 ? 'view' : 'views'} · ${shortDay(d.key)}`}
                    </span>
                  </div>
                ))}
              </div>
            </div>
            <div className="xaxis" aria-hidden="true">
              {ticks.map((i) => (
                <span key={i}>{i === a.days.length - 1 ? 'Today' : shortDay(a.days[i].key)}</span>
              ))}
            </div>
          </figure>

          <div className="tops">
            <TopList title="Top pages" rows={a.pages} total={a.total} />
            <TopList
              title="Where visitors came from"
              rows={a.referrers}
              total={a.total}
              label={(k) => k || 'Direct / unknown'}
            />
            <TopList
              title="Devices"
              rows={a.devices}
              total={a.total}
              label={(k) => k[0].toUpperCase() + k.slice(1)}
              icon={(k) => {
                const Icon = DEVICE_ICONS[k as keyof typeof DEVICE_ICONS];
                return Icon ? <Icon className="lucide" aria-hidden="true" /> : null;
              }}
            />
          </div>
        </div>
      )}
    </section>
  );
}
