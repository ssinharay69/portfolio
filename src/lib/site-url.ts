/**
 * The site's public address, for absolute links in metadata, the sitemap and robots.txt.
 * SITE_URL wins if set; otherwise Netlify's own URL variable; otherwise a sensible default.
 */
export function siteUrl(): string {
  const v = process.env.SITE_URL || process.env.URL;
  if (v) return v.replace(/\/$/, '');
  return process.env.NODE_ENV === 'production'
    ? 'https://sayantan-devfolio.netlify.app'
    : 'http://localhost:4747';
}
