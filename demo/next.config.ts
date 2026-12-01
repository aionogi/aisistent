import type { NextConfig } from "next";

const isProduction = process.env.NODE_ENV === "production";

// Static security headers for every response. The Content-Security-Policy is
// set per request in proxy.ts because its script nonce must be unique.
const securityHeaders = [
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  // The microphone only for this site's own pages (the voice test call), never for frames of other sites.
  { key: "Permissions-Policy", value: "camera=(), microphone=(self), geolocation=(), payment=(), usb=()" },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  ...(isProduction ? [{ key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" }] : []),
];

const config: NextConfig = {
  images: { unoptimized: true },
  trailingSlash: true,
  devIndicators: false,
  poweredByHeader: false,
  async headers() {
    return [
      { source: "/:path((?!chat/).*)", headers: securityHeaders },
      // A firm's website chat is framed by the firm's own websites; proxy.ts lists them in the
      // Content-Security-Policy (frame-ancestors), which replaces X-Frame-Options there.
      { source: "/chat/:path*", headers: securityHeaders.filter((header) => header.key !== "X-Frame-Options") },
    ];
  },
};

export default config;
