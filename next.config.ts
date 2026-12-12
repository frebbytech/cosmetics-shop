import type { NextConfig } from "next";
import path from "node:path";

const isDev = process.env.NODE_ENV !== 'production';

// Google Maps (contact page) and the YouTube video (home page) are the only
// third parties the site loads. Next.js needs 'unsafe-inline' for its inline
// bootstrap scripts unless a nonce-based setup is used.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ''} https://maps.googleapis.com https://maps.gstatic.com`,
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "img-src 'self' data: blob: https:",
  "font-src 'self' data: https://fonts.gstatic.com",
  `connect-src 'self' https://maps.googleapis.com https://*.googleapis.com https://*.gstatic.com${isDev ? ' ws: wss:' : ''}`,
  'frame-src https://www.youtube.com https://www.youtube-nocookie.com https://www.google.com',
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ['upgrade-insecure-requests']),
].join('; ');

const securityHeaders = [
  { key: 'Content-Security-Policy', value: contentSecurityPolicy },
  { key: 'Strict-Transport-Security', value: 'max-age=63072000; includeSubDomains' },
  { key: 'X-Frame-Options', value: 'DENY' },
  { key: 'X-Content-Type-Options', value: 'nosniff' },
  { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
  { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
];

const nextConfig: NextConfig = {
  images: {
    unoptimized: true,
  },
  experimental: {
    reactDebugChannel: false,
  },
  turbopack: {},
  async headers() {
    return [
      {
        source: '/:path*',
        headers: securityHeaders,
      },
    ];
  },
  webpack(config, { dev, isServer }) {
    if (dev && !isServer) {
      const originalEntry = config.entry;
      const guardPath = path.resolve(process.cwd(), "src/lib/dev-hmr-guard.ts");
      const loaderPath = path.resolve(process.cwd(), "scripts/hmr-ws-loader.cjs");

      config.module = config.module || {};
      config.module.rules = config.module.rules || [];
      config.module.rules.push({
        test: /next[\\/]dist[\\/]client[\\/]dev[\\/]hot-reloader[\\/]app[\\/]web-socket\.js$/,
        use: [loaderPath],
      });

      config.entry = async () => {
        const entries =
          typeof originalEntry === "function" ? await originalEntry() : originalEntry;
        if (entries && typeof entries === "object" && entries["main-app"]) {
          const mainApp = entries["main-app"] as string[] | { import?: string[] };
          if (Array.isArray(mainApp)) {
            if (!mainApp.includes(guardPath)) {
              entries["main-app"] = [guardPath, ...mainApp];
            }
          } else if (mainApp && Array.isArray(mainApp.import)) {
            if (!mainApp.import.includes(guardPath)) {
              mainApp.import = [guardPath, ...mainApp.import];
            }
          }
        }
        return entries;
      };
    }
    return config;
  },
};

export default nextConfig;
