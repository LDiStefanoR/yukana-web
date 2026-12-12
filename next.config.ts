import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Keep SSR flexible for cart/auth chrome on first paint
  cacheComponents: false,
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
