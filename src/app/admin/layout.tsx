import type { Metadata } from 'next';
import './admin.css';
import { adminSans } from '@/lib/fonts';

export const metadata: Metadata = { title: 'Admin — Devfolio', robots: { index: false, follow: false } };

/** Font and styles for every /admin page, including sign-in. The panel shell lives in (panel)/layout. */
export default function AdminRoot({ children }: { children: React.ReactNode }) {
  return <div className={`dfa ${adminSans.variable}`}>{children}</div>;
}
