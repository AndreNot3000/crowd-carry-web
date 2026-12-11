import type { NextConfig } from "next";

const receiverPortalHeaders = [
  { key: "Referrer-Policy", value: "no-referrer" },
  { key: "Cache-Control", value: "no-store, private" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  transpilePackages: ["@crowdcarry/shared-types", "@crowdcarry/api-contracts"],
  async headers() {
    return [
      {
        source: "/track/:path*",
        headers: receiverPortalHeaders,
      },
      {
        source: "/delivery/:path*",
        headers: receiverPortalHeaders,
      },
    ];
  },
};

export default nextConfig;
