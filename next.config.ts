import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";
import { UNIFIED_STAFF_LOGIN_ROUTE } from "./src/lib/authRoutes";

const lanDevOrigins = Object.values(networkInterfaces())
  .flat()
  .filter((info): info is NonNullable<typeof info> => Boolean(info && info.family === "IPv4" && !info.internal))
  .map((info) => info.address);

const NOINDEX_HEADER = [
  { key: "X-Robots-Tag", value: "noindex, nofollow, noarchive" },
];

const NOINDEX_PATH_SOURCES = [
  "/admin/:path*",
  "/team/:path*",
  "/judge/:path*",
  "/participant/:path*",
  "/super-admin/:path*",
  "/login",
  "/x/:path*",
  "/management/:path*",
  "/offline",
  "/api/:path*",
  "/:festSlug/admin/:path*",
  "/:festSlug/team/:path*",
  "/:festSlug/judge/:path*",
  "/:festSlug/participant/:path*",
  "/:festSlug/login",
] as const;

const nextConfig: NextConfig = {
  // Required by Google AI Studio / Cloud Run for a self-contained Node.js server.
  output: "standalone",
  poweredByHeader: false,
  images: {
    formats: ["image/avif", "image/webp"],
  },
  experimental: {
    agentUpgrade: "security",
  },
  serverExternalPackages: ["firebase-admin"],
  allowedDevOrigins: ["*.run.app", "localhost", "127.0.0.1", ...lanDevOrigins],
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-DNS-Prefetch-Control", value: "on" },
        ],
      },
      ...NOINDEX_PATH_SOURCES.map((source) => ({
        source,
        headers: NOINDEX_HEADER,
      })),
      {
        source: "/sw.js",
        headers: [
          { key: "Content-Type", value: "application/javascript; charset=utf-8" },
          { key: "Cache-Control", value: "no-cache, no-store, must-revalidate" },
          { key: "Content-Security-Policy", value: "default-src 'self'; script-src 'self'" },
        ],
      },
    ];
  },
  async redirects() {
    return [
      // Retire legacy staff login entry points and redirect to the unified staff login route.
      // Next.js preserves query parameters on redirects automatically.
      { source: "/admin/login", destination: UNIFIED_STAFF_LOGIN_ROUTE, permanent: false },
      { source: "/team/login", destination: UNIFIED_STAFF_LOGIN_ROUTE, permanent: false },
      { source: "/management", destination: UNIFIED_STAFF_LOGIN_ROUTE, permanent: false },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
