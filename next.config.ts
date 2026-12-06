import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Keep the existing Vercel/local output; containers use the minimal Node server.
  output: process.env.DOCKER_BUILD === "1" ? "standalone" : undefined,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "sapphire-known-weasel-75.mypinata.cloud",
      },
    ],
  },
};

export default nextConfig;
