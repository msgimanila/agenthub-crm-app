import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  experimental: {
    serverActions: {
      // The CSV import sends the whole file in one request. Next's default limit is 1 MB, which is too small
      // for a few thousand contacts with notes. Vercel rejects bodies above about 4.5 MB, so stay under that.
      bodySizeLimit: "4mb",
    },
  },
};

export default nextConfig;
