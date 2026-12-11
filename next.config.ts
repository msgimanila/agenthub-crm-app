import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // The bridge ships TypeScript source, so Next.js must compile it.
  transpilePackages: ["@yourorg/agenthub-bridge"],
};

export default nextConfig;
