import './site.css';
import { siteMono } from '@/lib/fonts';
import { getSiteSettings } from '@/lib/data';
import { Beacon } from './_site/Beacon';
import { Cursor } from './_site/Cursor';
import { SmoothScroll } from './_site/SmoothScroll';

/** Public site shell: one font, the plain-CSS system in site.css, the caret cursor, smooth scrolling and the visit counter. */
export default async function SiteLayout({ children }: { children: React.ReactNode }) {
  const { analyticsEnabled } = await getSiteSettings();
  return (
    <div className={`df ${siteMono.variable}`}>
      <Cursor />
      <SmoothScroll />
      <Beacon enabled={analyticsEnabled} />
      {children}
    </div>
  );
}
