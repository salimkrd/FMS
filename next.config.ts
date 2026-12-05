import type { NextConfig } from "next";
import { networkInterfaces } from "node:os";
import { UNIFIED_STAFF_LOGIN_ROUTE } from "./src/lib/authRoutes";

const lanDevOrigins = Object.values(networkInterfaces())
  .flat()
  .filter((info): info is NonNullable<typeof info> => Boolean(info && info.family === "IPv4" && !info.internal))
  .map((info) => info.address);

const nextConfig: NextConfig = {
  // Required by Google AI Studio / Cloud Run for a self-contained Node.js server.
  output: "standalone",
  experimental: {
    agentUpgrade: "security",
  },
  serverExternalPackages: ["firebase-admin"],
  allowedDevOrigins: ["*.run.app", "localhost", "127.0.0.1", ...lanDevOrigins],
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
