import type { NextConfig } from "next";

// No CSP yet. Nothing loads from a CDN, so one could be added.
const securityHeaders = [
  // No `preload` — hard to reverse.
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  // Stops URL tokens leaking via Referer cross-origin.
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  // camera=() doesn't affect <input capture> file pickers.
  {
    key: "Permissions-Policy",
    value: "camera=(), microphone=(), geolocation=(), browsing-topics=()",
  },
];

const nextConfig: NextConfig = {
  poweredByHeader: false,
  // `next dev` would print action arguments, and a rejected signup's hold a payment handle.
  logging: { serverFunctions: false },
  experimental: {
    // Room for a receipt photo (`MAX_PHOTO_BYTES`). It applies to every action, so keep it low.
    serverActions: { bodySizeLimit: "2mb" },
  },
  headers() {
    return Promise.resolve([{ source: "/:path*", headers: securityHeaders }]);
  },
};

export default nextConfig;
