import { Suspense } from 'react';
import { redirect } from 'next/navigation';
import { ExternalLink, Github, LogOut } from 'lucide-react';
import { currentAdmin, signOut } from '@/auth';
import { unreadCount } from '@/lib/admin/load';
import { Crumbs, SideNav } from './SideNav';
import { ThemeToggle } from '@/lib/theme/ThemeToggle';

/**
 * Second lock: proxy.ts already redirects visitors without an admin session, but the panel
 * checks again here so a page can never render for someone who isn't on the allowlist.
 * Reading the session cookie makes this dynamic, so it sits inside <Suspense>.
 */
async function Gate({ children }: { children: React.ReactNode }) {
  const admin = await currentAdmin();
  if (!admin) redirect('/admin/sign-in');
  const unread = await unreadCount();

  async function doSignOut() {
    'use server';
    await signOut({ redirectTo: '/admin/sign-in' });
  }

  return (
    <div className="app">
      <aside className="side">
        <div className="brand">
          <div className="mark" aria-hidden="true">
            D
          </div>
          <div>
            <b>Devfolio</b>
            <span>Admin</span>
          </div>
        </div>
        <SideNav counts={{ messages: unread }} />
        <div className="me">
          <div className="av">
            {admin.image ? (
              // eslint-disable-next-line @next/next/no-img-element -- tiny GitHub avatar, no optimisation needed
              <img src={admin.image} alt="" width={30} height={30} />
            ) : (
              <Github className="lucide" aria-hidden="true" />
            )}
          </div>
          <div className="who">
            Signed in with GitHub<b>{admin.login}</b>
          </div>
          <form action={doSignOut}>
            <button className="ico" type="submit" aria-label="Sign out" title="Sign out">
              <LogOut className="lucide" aria-hidden="true" />
            </button>
          </form>
        </div>
      </aside>
      <main className="page">
        <div className="top">
          <div className="top-in">
            <Crumbs />
            <ThemeToggle variant="admin" />
            <a className="btn btn-q" href="/" target="_blank" rel="noreferrer">
              <ExternalLink className="lucide" aria-hidden="true" />
              View site
            </a>
            <form action={doSignOut} className="signout-m">
              <button className="ico" type="submit" aria-label="Sign out" title="Sign out">
                <LogOut className="lucide" aria-hidden="true" />
              </button>
            </form>
          </div>
        </div>
        <div className="wrap">{children}</div>
      </main>
    </div>
  );
}

export default function PanelLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={null}>
      <Gate>{children}</Gate>
    </Suspense>
  );
}
