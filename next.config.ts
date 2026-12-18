import type { NextConfig } from "next";

// In production the browser talks to this site only; Next forwards /api/v1 and /socket.io to the
// backend. That keeps the session cookie first-party (a Vercel site and a Render site are
// different sites, so a cookie set by the API would be refused). Unset in local development.
const backend = process.env.BACKEND_ORIGIN?.replace(/\/$/, "");

const config: NextConfig = {
  typedRoutes: true,
  devIndicators: false,
  turbopack: { root: process.cwd() },
  skipTrailingSlashRedirect: true,
  async rewrites() {
    if (!backend) return [];
    return [
      { source: "/api/v1/:path*", destination: `${backend}/api/v1/:path*` },
      // The trailing slash matters to the Socket.IO server.
      { source: "/socket.io/", destination: `${backend}/socket.io/` },
      { source: "/socket.io/:path+", destination: `${backend}/socket.io/:path+` },
    ];
  },
};

export default config;
