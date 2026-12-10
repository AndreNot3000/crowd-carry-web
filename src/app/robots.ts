import type { MetadataRoute } from "next";

export default function robots(): MetadataRoute.Robots {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://crowdcarry.ng";
  return {
    rules: [
      {
        userAgent: "*",
        allow: [
          "/",
          "/about",
          "/how-it-works",
          "/become-a-carrier",
          "/send-a-package",
          "/contact",
          "/terms",
          "/privacy",
        ],
        disallow: [
          "/admin",
          "/operations",
          "/finance",
          "/hub",
          "/carrier",
          "/shipper",
          "/apply-carrier",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
  };
}
