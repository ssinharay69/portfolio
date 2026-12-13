import type { MetadataRoute } from 'next';
import { getSiteSettings } from '@/lib/data';
import { siteUrl } from '@/lib/site-url';

/** /sitemap.xml: the public pages, dated by the last content save. */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const { updatedAt, hasResume } = await getSiteSettings();
  const base = siteUrl();
  const pages = ['', '/projects', ...(hasResume ? ['/resume.pdf'] : [])];
  return pages.map((p) => ({ url: `${base}${p}`, lastModified: updatedAt }));
}
