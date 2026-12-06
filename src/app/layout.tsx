import type { Metadata } from 'next';
import '@/styles/globals.css';
import { siteConfig } from '@/lib/site';

export const metadata: Metadata = {
  title: {
    default: `${siteConfig.brand} — ${siteConfig.name}, ${siteConfig.role}`,
    template: `%s — ${siteConfig.brand}`,
  },
  description: siteConfig.description,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
