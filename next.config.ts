import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  outputFileTracingIncludes: {
    "/api/support-chat": ["./Asset/Juknis.md"],
  },
};

export default nextConfig;
