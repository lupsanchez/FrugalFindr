import type { NextConfig } from "next";
import path from "path";

const nextConfig: NextConfig = {
  // Point at the git repo root so Vercel finds .next correctly in this monorepo
  outputFileTracingRoot: path.join(__dirname, "../.."),
};

export default nextConfig;
