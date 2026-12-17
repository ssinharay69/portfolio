import type { Degree, Job, ResultItem, SiteSettings, SkillGroup } from '@/lib/data';
import { CountUp } from './CountUp';
import { Typed } from './Typed';
import { jobDates } from './format';

export function Description({ settings, results }: { settings: SiteSettings; results: ResultItem[] }) {
  return (
    <>
      <h2>
        <Typed kind="cmd" text="DESCRIPTION" />
      </h2>
      <div className="ind">
        {settings.description ? (
          <p>
            <Typed text={settings.description} />
          </p>
        ) : null}
        {results.length > 0 ? (
          <ul className="results">
            {results.map((r) => (
              <li key={r.id}>
                <span className="metric">
                  <CountUp value={r.value} from={r.countFrom} to={r.countTo} />
                  {r.was ? <s>was {r.was}</s> : null}
                </span>
                <span className="what">
                  <Typed text={r.caption} />
                </span>
              </li>
            ))}
          </ul>
        ) : null}
      </div>
    </>
  );
}

/** Native <details>: opens and closes with no JavaScript at all. */
export function History({ jobs, hasResume }: { jobs: Job[]; hasResume: boolean }) {
  if (jobs.length === 0) return null;
  return (
    <>
      <h2>
        <Typed kind="cmd" text="HISTORY" />
      </h2>
      <div className="ind">
        {jobs.map((j) => (
          <details className="commit" key={j.id}>
            <summary>
              <span className="node" aria-hidden="true">
                *
              </span>
              <span className="when">{jobDates(j.start, j.end, j.current)}</span>
              <span className="co">
                <Typed text={j.company} />
              </span>
              <span className="role">
                <Typed text={j.role} />
              </span>
              {j.commits.map((c, i) => (
                <span className="msg" key={i}>
                  <b>{c.prefix}:</b> <Typed text={c.message} />
                </span>
              ))}
              <span className="toggle" aria-hidden="true" />
            </summary>
            <div className="body">
              {j.roles.length > 1 ? (
                <ul className="roles" aria-label={`Roles at ${j.company}`}>
                  {j.roles.map((r, i) => (
                    <li key={i}>
                      <span className="when">{r.start}</span>
                      {i === j.roles.length - 1 ? (
                        <>
                          <b>init:</b> joined as {r.title}
                        </>
                      ) : (
                        <>
                          <b>tag:</b> promoted to {r.title}
                        </>
                      )}
                    </li>
                  ))}
                </ul>
              ) : null}
              {j.highlights.length > 0 ? (
                <ul>
                  {j.highlights.map((h, i) => (
                    <li key={i}>{h}</li>
                  ))}
                </ul>
              ) : null}
              {j.tech.length > 0 ? <p className="stack">{j.tech.join(', ')}</p> : null}
            </div>
          </details>
        ))}
        {hasResume ? (
          <p className="resume">
            <Typed text="get the full version:" /> <a href="/resume.pdf">resume.pdf</a>
          </p>
        ) : null}
      </div>
    </>
  );
}

export function Skills({ groups }: { groups: SkillGroup[] }) {
  if (groups.length === 0) return null;
  return (
    <>
      <h2 id="skills">
        <Typed kind="cmd" text="SKILLS" />
      </h2>
      <dl className="ind skills">
        {groups.map((g) => (
          <div key={g.id}>
            <dt>
              <Typed text={g.group} />
            </dt>
            <dd>
              <Typed text={g.items.join(', ')} />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}

export function Education({ degrees }: { degrees: Degree[] }) {
  if (degrees.length === 0) return null;
  return (
    <>
      <h2>
        <Typed kind="cmd" text="EDUCATION" />
      </h2>
      <dl className="ind">
        {degrees.map((d) => (
          <div key={d.id}>
            <dt>
              <Typed text={d.institution} />{' '}
              <span>
                {d.startYear}–{d.endYear ?? 'now'}
              </span>
            </dt>
            <dd>
              <Typed text={`${d.degree}${d.note ? `. ${d.note}` : ''}`} />
            </dd>
          </div>
        ))}
      </dl>
    </>
  );
}
