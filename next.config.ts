import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  transpilePackages: ["@crowdcarry/shared-types", "@crowdcarry/api-contracts"],
};

export default nextConfig;
