"use client";

import Image from "next/image";
import { ArrowDownRight, ArrowUpRight } from "lucide-react";
import { motion } from "framer-motion";
import type { ContactSettings, SiteConfig } from "@/lib/types";

const EASE = [0.22, 1, 0.36, 1] as const;

export function HeroSection({
  config,
  contacts
}: {
  config: SiteConfig | null;
  contacts?: ContactSettings | null;
}) {
  const headline = config?.title?.trim() || "Software engineer building fast, expressive web products.";
  const summary =
    config?.about_me
      ?.split("\n")
      .map((line) => line.trim())
      .filter(Boolean)
      .join(" ") ||
    "Full-stack developer focused on crisp interfaces, resilient backend architecture, and thoughtful interaction craft.";

  const quickLinks = [
    contacts?.github_url ? { label: "GitHub", href: contacts.github_url } : null,
    contacts?.linkedin_url ? { label: "LinkedIn", href: contacts.linkedin_url } : null,
    contacts?.resume_url ? { label: "Resume", href: contacts.resume_url } : null
  ].filter(Boolean) as { label: string; href: string }[];

  return (
    <section
      id="home"
      className="relative w-full overflow-hidden border-b border-line pt-28 pb-16 md:pt-36 md:pb-24"
    >
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, ease: EASE }}
        >
          <h1 className="font-display font-medium text-ink text-[clamp(2.85rem,8.4vw,7.25rem)] leading-[0.95] tracking-[-0.04em] max-w-[16ch]">
            {headline}
          </h1>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45, delay: 0.08, ease: EASE }}
          className="mt-10 md:mt-14 grid grid-cols-1 md:grid-cols-12 gap-8 md:gap-10 items-end"
        >
          <div className="md:col-span-7 flex flex-col items-start gap-8">
            <p className="text-base md:text-lg leading-relaxed text-muted max-w-[58ch]">
              {summary}
            </p>

            <div className="flex flex-wrap items-center gap-6">
              <a
                href="#projects"
                className="group inline-flex items-center gap-2.5 bg-ink text-paper px-6 py-3.5 text-sm font-medium transition-colors duration-200 hover:bg-accent hover:text-white"
              >
                View selected work
                <ArrowDownRight
                  size={17}
                  className="transition-transform duration-200 group-hover:translate-x-0.5 group-hover:translate-y-0.5"
                />
              </a>

              {quickLinks.map((link) => (
                <a
                  key={link.label}
                  href={link.href}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-sm font-medium text-muted transition-colors duration-200 hover:text-ink"
                >
                  {link.label}
                  <ArrowUpRight size={14} />
                </a>
              ))}
            </div>
          </div>

          {config?.avatar_url && (
            <div className="md:col-span-5 flex md:justify-end">
              <div className="group relative aspect-[4/5] w-full max-w-[300px] overflow-hidden border border-line bg-surface">
                <Image
                  src={config.avatar_url}
                  alt={config.display_name || "John Lozada"}
                  fill
                  sizes="(max-width: 768px) 300px, 320px"
                  className={`object-cover object-top transition-opacity duration-500 ${
                    config.hover_avatar_url ? "group-hover:opacity-0" : ""
                  }`}
                  priority
                />
                {config.hover_avatar_url && (
                  <Image
                    src={config.hover_avatar_url}
                    alt={`${config.display_name || "John Lozada"} portrait`}
                    fill
                    sizes="(max-width: 768px) 300px, 320px"
                    className="object-cover object-top opacity-0 transition-opacity duration-500 group-hover:opacity-100"
                  />
                )}
              </div>
            </div>
          )}
        </motion.div>
      </div>
    </section>
  );
}
