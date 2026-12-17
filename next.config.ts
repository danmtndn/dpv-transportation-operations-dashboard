import type { NextConfig } from "next";

// cacheComponents / partialPrefetching are off on purpose: every page is
// per-user and per-request (docs/08-decisions.md, ADR-008).
const nextConfig: NextConfig = {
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
