import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Old sign-in pages and the doctor and patient portals; everything is in the clinic portal now.
  redirects: async () => ["/login/:path*", "/doctor/:path*", "/patient/:path*"].map((source) => ({ source, destination: "/", permanent: false })),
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
