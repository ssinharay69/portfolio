import NextAuth from 'next-auth';
import GitHub from 'next-auth/providers/github';

/**
 * Admin sign-in: GitHub only, and only the GitHub accounts listed in ADMIN_GITHUB_LOGINS
 * (comma-separated, case-insensitive). Everyone else is turned away at sign-in.
 *
 * Sessions are JWTs in an encrypted cookie (no database table). AUTH_SECRET encrypts them;
 * AUTH_GITHUB_ID / AUTH_GITHUB_SECRET come from the GitHub OAuth app. Auth.js reads those
 * three names from the environment by itself.
 */
export function adminLogins(): string[] {
  return (process.env.ADMIN_GITHUB_LOGINS ?? '')
    .split(',')
    .map((s) => s.trim().toLowerCase())
    .filter(Boolean);
}

export const githubConfigured = () => Boolean(process.env.AUTH_GITHUB_ID && process.env.AUTH_GITHUB_SECRET);

export const { handlers, auth, signIn, signOut } = NextAuth({
  // GitHub now sends `iss` on the callback (RFC 9207). Auth.js's GitHub provider has no issuer,
  // so it compares against a placeholder and fails with error=Configuration. Set the real one.
  providers: [GitHub({ issuer: 'https://github.com/login/oauth' })],
  session: { strategy: 'jwt', maxAge: 60 * 60 * 24 * 7 },
  pages: { signIn: '/admin/sign-in', error: '/admin/sign-in' },
  callbacks: {
    // the allowlist: runs once, when GitHub sends the user back
    signIn({ account, profile }) {
      if (account?.provider !== 'github') return false;
      const login = String((profile as { login?: string } | undefined)?.login ?? '').toLowerCase();
      return login !== '' && adminLogins().includes(login);
    },
    jwt({ token, profile }) {
      if (profile && 'login' in profile) token.login = String(profile.login);
      return token;
    },
    session({ session, token }) {
      if (session.user && typeof token.login === 'string') (session.user as { login?: string }).login = token.login;
      return session;
    },
  },
});

/** The GitHub login of the signed-in admin, or null. */
export async function currentAdmin(): Promise<{ login: string; name: string | null; image: string | null } | null> {
  const session = await auth();
  const user = session?.user as { login?: string; name?: string | null; image?: string | null } | undefined;
  if (!user?.login || !adminLogins().includes(user.login.toLowerCase())) return null;
  return { login: user.login, name: user.name ?? null, image: user.image ?? null };
}

export const { GET, POST } = handlers;
