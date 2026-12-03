import type { MetadataRoute } from "next";
import { listPublicSlugs } from "@/lib/profile/queries";
import { absoluteUrl } from "@/lib/site";

export const revalidate = 3600;

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const profiles = await listPublicSlugs();
  return [
    {
      url: absoluteUrl("/"),
      lastModified: profiles[0]?.updatedAt ?? new Date(),
      changeFrequency: "daily",
      priority: 1,
    },
    ...profiles.map((p) => ({
      url: absoluteUrl(`/students/${p.slug}`),
      lastModified: p.updatedAt,
      changeFrequency: "weekly" as const,
      priority: p.isResearcher ? 0.9 : 0.7,
    })),
    { url: absoluteUrl("/for-ai"), changeFrequency: "monthly", priority: 0.3 },
  ];
}
