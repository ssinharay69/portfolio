import type { Metadata, Viewport } from 'next';
import { siteUrl } from '@/lib/site-url';
import { themeScript } from '@/lib/theme/script';

// Pages set their own title and description from the database (see src/app/(site)/page.tsx).
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: 'Devfolio',
  openGraph: { type: 'website', siteName: 'Devfolio', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = {
  themeColor: [
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
    { media: '(prefers-color-scheme: light)', color: '#f7f7f4' },
  ],
  colorScheme: 'dark light',
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    // data-theme is set by the head script before React loads, so React must not "correct" it
    <html lang="en" data-scroll-behavior="smooth" suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
