import type { Degree, Job, ResultItem, SiteSettings } from '@/lib/data';
import { CountUp } from './CountUp';
import { JobDrawer } from './JobDrawer';
import { Typed } from './Typed';
import { jobDates } from './format';

export function Description({ settings, results }: { settings: SiteSettings; results: ResultItem[] }) {
  return (
    <>
      <h2 id="description">
        <Typed text="DESCRIPTION" />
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

/** Each job opens to its details (JobDrawer.tsx). */
export function History({ jobs, hasResume }: { jobs: Job[]; hasResume: boolean }) {
  if (jobs.length === 0) return null;
  return (
    <>
      <h2 id="history">
        <Typed text="HISTORY" />
      </h2>
      <div className="ind">
        {jobs.map((j) => (
          <JobDrawer key={j.id}>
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
          </JobDrawer>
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

export function Education({ degrees }: { degrees: Degree[] }) {
  if (degrees.length === 0) return null;
  return (
    <>
      <h2 id="education">
        <Typed text="EDUCATION" />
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
