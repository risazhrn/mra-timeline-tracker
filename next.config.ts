import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Calendar was folded into the Roadmap and Projects moved under it (v0.2); keep old links working.
  async redirects() {
    return [
      { source: "/calendar", destination: "/roadmap", permanent: false },
      { source: "/projects", destination: "/roadmap?view=projects", permanent: false },
      { source: "/projects/:id", destination: "/roadmap/projects/:id", permanent: false },
    ];
  },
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
};

export default nextConfig;
