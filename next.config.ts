import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Keep SSR flexible for cart/auth chrome on first paint
  cacheComponents: false,
  // Allow phone access to HMR over LAN
  allowedDevOrigins: ["192.168.100.13", "localhost", "127.0.0.1"],
  turbopack: {
    root: path.join(__dirname),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
