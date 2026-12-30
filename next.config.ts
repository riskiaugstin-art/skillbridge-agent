
import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  poweredByHeader: false,
  async headers() {
    const common = [
      { key: "X-Content-Type-Options", value: "nosniff" },
      { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      { key: "X-Frame-Options", value: "DENY" },
      { key: "Content-Security-Policy", value: "frame-ancestors 'none'; base-uri 'self'; object-src 'none'; form-action 'self'" },
      { key: "Permissions-Policy", value: "geolocation=(), microphone=()" },
    ];
    const privateHeaders = [{ key: "Cache-Control", value: "private, no-store" }];
    return [
      { source: "/:path*", headers: common },
      { source: "/api/:path*", headers: privateHeaders },
      { source: "/dashboard/:path*", headers: privateHeaders },
    ];
  },
  cacheComponents: true,
  partialPrefetching: true,

  serverExternalPackages: [
    "pdf-parse",
    "@napi-rs/canvas",
    "tesseract.js",
  ],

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
