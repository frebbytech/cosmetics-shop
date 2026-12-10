import type { NextConfig } from "next";
import path from "node:path";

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
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=()' },
        ],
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
