import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  // Old sign-in addresses; the clinic now has one sign-in page.
  redirects: async () => ["/login", "/login/super-admin", "/login/doctor"].map((source) => ({ source, destination: "/", permanent: false })),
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
