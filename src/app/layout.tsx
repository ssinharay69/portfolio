import type { Metadata } from 'next';

// Pages set their own title and description from the database (see src/app/(site)/page.tsx).
export const metadata: Metadata = { title: 'Devfolio' };

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body suppressHydrationWarning>{children}</body>
    </html>
  );
}
