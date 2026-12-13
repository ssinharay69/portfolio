import type { Metadata, Viewport } from 'next';
import { siteUrl } from '@/lib/site-url';

// Pages set their own title and description from the database (see src/app/(site)/page.tsx).
export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: 'Devfolio',
  openGraph: { type: 'website', siteName: 'Devfolio', locale: 'en_IN' },
  twitter: { card: 'summary_large_image' },
};

export const viewport: Viewport = { themeColor: '#0a0a0a', colorScheme: 'dark' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
