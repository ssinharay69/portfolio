import { Suspense } from 'react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { Github } from 'lucide-react';
import { currentAdmin, githubConfigured, signIn } from '@/auth';

const ERRORS: Record<string, string> = {
  AccessDenied: 'That GitHub account is not allowed into this admin.',
  Configuration: 'Sign-in is not set up correctly on the server.',
};

/** Only same-site paths under /admin are allowed as the place to land after sign-in. */
const safeNext = (next: unknown) => (typeof next === 'string' && /^\/admin(\/|$)/.test(next) && !next.startsWith('/admin/sign-in') ? next : '/admin');

async function SignInCard({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  if (await currentAdmin()) redirect('/admin');
  const sp = await searchParams;
  const next = safeNext(sp.next);
  const error = typeof sp.error === 'string' ? (ERRORS[sp.error] ?? 'Sign-in failed. Please try again.') : null;
  const ready = githubConfigured();

  async function withGitHub() {
    'use server';
    await signIn('github', { redirectTo: next });
  }

  return (
    <div className="card">
      <div className="brand">
        <div className="mark" aria-hidden="true">
          D
        </div>
        <div>
          <b>Devfolio</b>
          <span>Admin</span>
        </div>
      </div>
      <h1>Sign in</h1>
      <p>Only the site owner&apos;s GitHub account can open the admin.</p>
      {error ? (
        <div className="err" role="alert">
          {error}
        </div>
      ) : null}
      {!ready ? (
        <div className="warn" role="status">
          GitHub sign-in is not configured on this server yet (AUTH_GITHUB_ID and AUTH_GITHUB_SECRET are missing).
        </div>
      ) : null}
      <form action={withGitHub}>
        <button className="btn btn-p" type="submit" disabled={!ready}>
          <Github className="lucide" aria-hidden="true" />
          Continue with GitHub
        </button>
      </form>
      <div className="foot">
        <Link href="/">Back to the site</Link>
      </div>
    </div>
  );
}

export default function SignInPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  return (
    <main className="signin">
      <Suspense fallback={null}>
        <SignInCard searchParams={searchParams} />
      </Suspense>
    </main>
  );
}
