import type { NextConfig } from 'next';

// Old marketing pages of the retired Autumn8 Field SaaS: permanent move to the studio home.
const MOVED = ['/pricing', '/features', '/how-it-works', '/industries', '/audit', '/get-started', '/onboarding'];

const nextConfig: NextConfig = {
  async rewrites() {
    return { beforeFiles: [{ source: '/', destination: '/home.html' }], afterFiles: [], fallback: [] };
  },
  async redirects() {
    return MOVED.map((source) => ({ source, destination: '/', statusCode: 301 as const }));
  },
  async headers() {
    return [
      // The old app registered /sw.js; browsers must always re-fetch it so the cleanup worker installs.
      { source: '/sw.js', headers: [{ key: 'Cache-Control', value: 'no-cache, no-store, must-revalidate' }] },
      { source: '/home.html', headers: [{ key: 'Cache-Control', value: 'public, max-age=0, must-revalidate' }] },
    ];
  },
};

export default nextConfig;
