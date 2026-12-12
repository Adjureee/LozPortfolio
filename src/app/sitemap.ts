import type { MetadataRoute } from "next";
import { createClient } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const baseUrl = process.env.NEXT_PUBLIC_SITE_URL || "https://lozportfolio.vercel.app";

  const entries: MetadataRoute.Sitemap = [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: "weekly",
      priority: 1
    },
    {
      url: `${baseUrl}/os-showcase`,
      lastModified: new Date(),
      changeFrequency: "monthly",
      priority: 0.7
    }
  ];

  try {
    const supabase = await createClient();
    const { data: projects } = await supabase
      .from("projects")
      .select("id, created_at")
      .order("created_at", { ascending: false });

    if (projects) {
      for (const project of projects) {
        entries.push({
          url: `${baseUrl}/project/${project.id}`,
          lastModified: project.created_at ? new Date(project.created_at) : new Date(),
          changeFrequency: "monthly",
          priority: 0.8
        });
      }
    }
  } catch {
    // Fall back to static routes if Supabase is unreachable
  }

  return entries;
}
