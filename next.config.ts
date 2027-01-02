import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { NextConfig } from 'next';

const root = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  output: 'standalone',
  poweredByHeader: false,
  // Allow dev access from LAN IPs and the hosted preview domain so dev assets & HMR
  // are not blocked (without this the login form is not hydrated when opened remotely).
  allowedDevOrigins: ['192.168.1.180', '127.0.0.1', 'project-manager.vkodes.tech'],
  turbopack: { root },
  outputFileTracingRoot: root,
  // Development email outbox can contain reset/invitation tokens. Never let
  // file tracing copy it into the production standalone build.
  outputFileTracingExcludes: {
    '/*': ['.mail-outbox/**'],
  },
  async headers() {
    const securityHeaders = [
      { key: 'X-Content-Type-Options', value: 'nosniff' },
      { key: 'X-Frame-Options', value: 'DENY' },
      { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
      { key: 'Permissions-Policy', value: 'camera=(), geolocation=(), microphone=()' },
    ];

    // In development, Turbopack chunk filenames are stable across source edits.
    // Prevent browsers and CDNs (e.g. Cloudflare) from caching stale JS/CSS
    // while the SSR HTML is already fresh, which causes hydration mismatches.
    if (process.env.NODE_ENV !== 'production') {
      return [
        { source: '/:path*', headers: securityHeaders },
        {
          source: '/_next/static/:path*',
          headers: [
            { key: 'Cache-Control', value: 'no-store, no-cache, must-revalidate, max-age=0' },
            { key: 'CDN-Cache-Control', value: 'no-store' },
            { key: 'Cloudflare-CDN-Cache-Control', value: 'no-store' },
            { key: 'Pragma', value: 'no-cache' },
          ],
        },
      ];
    }

    return [{ source: '/:path*', headers: securityHeaders }];
  },
};

export default nextConfig;
