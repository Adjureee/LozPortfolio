"use server";

import { createHash } from "crypto";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

function hashIp(ip: string): string {
  const salt = process.env.SUPABASE_SERVICE_ROLE_KEY || "loz-portfolio-salt";
  return createHash("sha256").update(`${ip}:${salt}`).digest("hex").slice(0, 16);
}

export async function recordVisitor() {
  try {
    const headersList = await headers();
    
    // Attempt to get IP from standard headers (Vercel, Cloudflare, etc)
    const forwardedFor = headersList.get("x-forwarded-for");
    const realIp = headersList.get("x-real-ip");
    
    // In local dev, this might be ::1
    const ip = forwardedFor ? forwardedFor.split(",")[0].trim() : (realIp || "127.0.0.1");

    // Attempt to get location from Vercel headers first (fastest)
    let city = headersList.get("x-vercel-ip-city");
    let country = headersList.get("x-vercel-ip-country");
    const latStr = headersList.get("x-vercel-ip-latitude");
    const lonStr = headersList.get("x-vercel-ip-longitude");
    
    let latitude: number | null = latStr ? parseFloat(latStr) : null;
    let longitude: number | null = lonStr ? parseFloat(lonStr) : null;
    const userAgent = headersList.get("user-agent") || "Unknown";

    // If no Vercel headers, do an HTTPS IP lookup only for non-local IPs
    if (!city && ip !== "127.0.0.1" && ip !== "::1") {
      try {
        const res = await fetch(`https://ipapi.co/${encodeURIComponent(ip)}/json/`, {
          cache: "no-store"
        });
        if (res.ok) {
          const data = await res.json();
          city = data.city || "Unknown";
          country = data.country_name || data.country || "Unknown";
          latitude = typeof data.latitude === "number" ? data.latitude : null;
          longitude = typeof data.longitude === "number" ? data.longitude : null;
        }
      } catch (e) {
        console.error("IP lookup failed", e);
      }
    }

    // Default fallbacks for local dev (Sets pin to Manila for testing)
    if (!city && (ip === "127.0.0.1" || ip === "::1")) {
      city = "Local City";
      country = "Local Country";
      latitude = 14.5995;
      longitude = 120.9842;
    }

    const supabase = await createClient();

    // Prevent duplicate logging in a short timeframe by checking recent visits?
    // For simplicity, we just insert it.
    await supabase.from("visitors").insert([
      {
        ip_address: hashIp(ip),
        city,
        country,
        latitude,
        longitude,
        user_agent: userAgent
      }
    ]);

    return { success: true };
  } catch (error) {
    console.error("Failed to record visitor", error);
    return { success: false };
  }
}
