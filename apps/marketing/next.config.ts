import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Keep file tracing inside apps/marketing (ignore Expo lockfile at repo root)
  outputFileTracingRoot: path.join(__dirname),
};

export default nextConfig;
