import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
  // dev server reachable from a phone on the same network
  allowedDevOrigins: ['localhost', '127.0.0.1', '192.168.1.10'],
  reactStrictMode: true,
  // Opt-in caching: data is fetched per request unless cached with 'use cache' (src/lib/data).
  cacheComponents: true,
  // The old pages now live as sections of the homepage.
  async redirects() {
    return [
      { source: '/about', destination: '/', permanent: true },
      { source: '/contact', destination: '/#know-more', permanent: true },
    ];
  },
};

export default nextConfig;
