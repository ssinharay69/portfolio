import { NextResponse } from 'next/server';
import { auth, adminLogins } from '@/auth';

/**
 * First lock: every /admin request without an admin session goes to the sign-in page.
 * (Second lock: each admin page and Server Action checks again with currentAdmin(),
 * because a proxy can be skipped by a misconfigured matcher, and actions can be called directly.)
 */
export const proxy = auth((req) => {
  const { pathname } = req.nextUrl;
  if (pathname.startsWith('/admin/sign-in')) return NextResponse.next();
  const login = (req.auth?.user as { login?: string } | undefined)?.login?.toLowerCase();
  if (login && adminLogins().includes(login)) return NextResponse.next();
  const url = new URL('/admin/sign-in', req.nextUrl.origin);
  url.searchParams.set('next', pathname);
  return NextResponse.redirect(url);
});

export const config = { matcher: ['/admin', '/admin/:path*'] };
