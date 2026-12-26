import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

const headers = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=()" },
];

const config: NextConfig = {
  poweredByHeader: false,
  // This folder is the whole project, even when a parent folder has a lockfile of its own.
  turbopack: { root: fileURLToPath(new URL(".", import.meta.url)) },
  devIndicators: false,
  agentRules: false,
  headers: async () => [{ source: "/:path*", headers }],
};

export default config;
