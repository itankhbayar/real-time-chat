import type { NextConfig } from "next";

/**
 * Proxy REST to the Express API so auth cookies stay first-party on the web origin.
 * - Local: API_INTERNAL_URL=http://localhost:4000
 * - Vercel: API_INTERNAL_URL=https://your-api.up.railway.app (server-only env)
 *
 * Socket.io always uses NEXT_PUBLIC_SOCKET_URL (direct WSS to the API host).
 */
const API_PROXY_TARGET =
  process.env.API_INTERNAL_URL?.replace(/\/$/, "") ?? "http://localhost:4000";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ["@chat/shared"],
  // Hide the Next.js "N" dev badge (bottom-left in development).
  devIndicators: false,
  async rewrites() {
    return [
      {
        source: "/backend/:path*",
        destination: `${API_PROXY_TARGET}/:path*`,
      },
    ];
  },
};

export default nextConfig;
