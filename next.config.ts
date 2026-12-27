import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// While developing, a phone in the same Wi-Fi opens the portal by the address of this computer.
const ownAddresses = Object.values(networkInterfaces()).flatMap((list) => list?.filter((n) => n.family === "IPv4" && !n.internal).map((n) => n.address) ?? []);

const nextConfig: NextConfig = {
  allowedDevOrigins: ownAddresses,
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
