import './site.css';
import { siteMono } from '@/lib/fonts';
import { Cursor } from './_site/Cursor';

/** Public site shell: one font, the plain-CSS system in site.css, and the caret cursor. */
export default function SiteLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className={`df ${siteMono.variable}`}>
      <Cursor />
      {children}
    </div>
  );
}
