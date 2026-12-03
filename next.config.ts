import type { NextConfig } from "next";

// In production, vercel.json routes /api/* to the Python agent service.
// In `next dev` there is no router in front, so proxy /api/* to the local
// FastAPI server (npm run dev:agent).
const agentDevUrl = process.env.AGENT_DEV_URL ?? "http://127.0.0.1:8000";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  async rewrites() {
    if (process.env.NODE_ENV !== "development") return [];
    return [{ source: "/api/:path*", destination: `${agentDevUrl}/api/:path*` }];
  },
};

export default nextConfig;
