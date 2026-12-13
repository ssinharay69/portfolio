import { Inter, Martian_Mono } from 'next/font/google';

/**
 * Fonts are downloaded at build time and served from this site (no request to Google
 * from visitors, no render-blocking @import, no layout shift while they load).
 *
 * Martian Mono is loaded as one variable font with its width axis: the site uses
 * wdth 87.5 for text and 112.5 for display type (the hero name, result numbers).
 */
export const siteMono = Martian_Mono({
  subsets: ['latin'],
  axes: ['wdth'],
  display: 'swap',
  variable: '--font-site',
});

/** The admin uses Inter, like the admin sample. */
export const adminSans = Inter({
  subsets: ['latin'],
  display: 'swap',
  variable: '--font-admin',
});
