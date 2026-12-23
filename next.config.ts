import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: false,
  images: {
    remotePatterns: [
      {
        protocol: "https",
        hostname: "admin.ducatindia.com",
        pathname: "/course/**",
      },
      {
        protocol: "https",
        hostname: "admin.ducatindia.com",
        pathname: "/blog/**",
      },
      {
        protocol: "https",
        hostname: "example.invalid",
        pathname: "/**",
      },
    ],
  },
};

export default nextConfig;
