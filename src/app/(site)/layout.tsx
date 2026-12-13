import './site.css';
import { siteMono } from '@/lib/fonts';
import { getSiteSettings } from '@/lib/data';
import { Beacon } from './_site/Beacon';
import { Cursor } from './_site/Cursor';

/** Public site shell: one font, the plain-CSS system in site.css, the caret cursor and the visit counter. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { analyticsEnabled } = await getSiteSettings();
  return (
    <div className={`df ${siteMono.variable}`}>
      <Cursor />
      <Beacon enabled={analyticsEnabled} />
      {children}
    </div>
  );
}
