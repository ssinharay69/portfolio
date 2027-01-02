import type { Metadata } from 'next';
import Link from 'next/link';
import './(site)/site.css';
import { siteMono } from '@/lib/fonts';
import { ManHead } from './(site)/_site/Chrome';
import { SectionLink } from './(site)/_site/SectionLink';

export const metadata: Metadata = { title: 'not found — Devfolio', robots: { index: false } };

/** Every unknown URL. Written like `man` answering a page it doesn't have. No database call, so it always renders. */
export default function NotFound() {
  return (
    <div className={`df ${siteMono.variable}`}>
      <ManHead section="DEVFOLIO(1)" />
      <main className="band plain nf">
        <div>
          <p className="nf-cmd">
            <span className="ps1">visitor@devfolio:~$</span> man this-page
          </p>
          <h1 className="page-title">No manual entry for this page</h1>
          <p className="nf-text">
            The link may be old, or the address has a typo. Try one of these:
          </p>
          <ul className="nf-links">
            <li>
              <Link href="/">cd ~</Link> <span>the homepage</span>
            </li>
            <li>
              <Link href="/projects">ls projects</Link> <span>everything I&apos;ve built</span>
            </li>
            <li>
              <SectionLink section="know-more">contact</SectionLink> <span>ask me directly</span>
            </li>
          </ul>
        </div>
      </main>
    </div>
  );
}
