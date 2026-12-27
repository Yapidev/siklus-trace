import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Dev only: the dev server allows just `localhost` by default. Opening the app at
  // 127.0.0.1 got /_next dev assets blocked, so client-only parts (Leaflet map, QR) failed.
  allowedDevOrigins: ["127.0.0.1"],
  images: {
    unoptimized: true,
  },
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
