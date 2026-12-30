import "server-only";

import { cache } from "react";
import { createPublicClient } from "@/lib/supabase/public";
import { createClient } from "@/lib/supabase/server";
import type { PortfolioData, Project } from "@/lib/types";

export async function getPortfolioData(): Promise<PortfolioData> {
  const supabase = createPublicClient();

  const [config, projects, experiences, achievements, contacts] = await Promise.all([
    supabase.from("site_config").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle(),
    supabase.from("projects").select("*").order("created_at", { ascending: false }),
    supabase.from("experiences").select("*").order("created_at", { ascending: false }),
    supabase.from("achievements").select("*").order("created_at", { ascending: false }),
    supabase.from("contact_settings").select("*").order("updated_at", { ascending: false }).limit(1).maybeSingle()
  ]);

  // Fail loudly: a cached page keeps its last good version when a refresh throws,
  // but would cache an empty portfolio if errors were treated as "no data".
  const failed = [config, projects, experiences, achievements, contacts].find((result) => result.error);
  if (failed?.error) throw new Error(`Failed to load portfolio content: ${failed.error.message}`);

  return {
    config: config.data ?? null,
    projects: projects.data ?? [],
    experiences: experiences.data ?? [],
    achievements: achievements.data ?? [],
    contacts: contacts.data ?? null
  };
}

const UUID = /^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i;

export const getProject = cache(async (id: string): Promise<Project | null> => {
  if (!UUID.test(id)) return null;
  const { data, error } = await createPublicClient().from("projects").select("*").eq("id", id).maybeSingle();
  if (error) throw new Error(`Failed to load project: ${error.message}`);
  return data;
});

export async function isCurrentUserAdmin() {
  const supabase = await createClient();
  const {
    data: { user }
  } = await supabase.auth.getUser();

  if (!user) return false;

  const { data } = await supabase
    .from("admin_profiles")
    .select("id")
    .eq("user_id", user.id)
    .eq("role", "admin")
    .maybeSingle();

  return Boolean(data);
}

export async function getMessages(): Promise<import("@/lib/types").ContactMessage[]> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("messages")
    .select("*")
    .order("created_at", { ascending: false });
  return data ?? [];
}
