import type { MetadataRoute } from "next";

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = process.env.NEXT_PUBLIC_APP_URL || "https://crowdcarry.ng";
  const routes = [
    "",
    "/about",
    "/how-it-works",
    "/become-a-carrier",
    "/send-a-package",
    "/contact",
    "/terms",
    "/privacy",
    "/login",
    "/register",
  ];
  return routes.map((route) => ({
    url: `${baseUrl}${route}`,
    lastModified: new Date(),
    changeFrequency: route === "" ? "daily" : "weekly",
    priority: route === "" ? 1.0 : 0.7,
  }));
}
