"use client";

import { useEffect, useState } from "react";
import { Download, Facebook, Github, Linkedin, ArrowUpRight, ArrowUp, MapPin } from "lucide-react";
import type { ContactSettings } from "@/lib/types";
import { useLenis } from "lenis/react";
import { ContactForm } from "@/components/public/contact-form";
import { MaskedReveal } from "@/components/public/masked-reveal";

const socialLinks = [
  { key: "github_url", label: "GitHub", icon: Github },
  { key: "linkedin_url", label: "LinkedIn", icon: Linkedin },
  { key: "facebook_url", label: "Facebook", icon: Facebook }
] as const;

function Footer({ displayName }: { displayName?: string | null }) {
  const [time, setTime] = useState("");
  const lenis = useLenis();
  const name = displayName?.trim() || "John Lyold Lozada";

  useEffect(() => {
    const updateTime = () => {
      setTime(
        new Date().toLocaleTimeString("en-US", {
          timeZone: "Asia/Manila",
          hour: "2-digit",
          minute: "2-digit"
        }) + " PHT"
      );
    };
    updateTime();
    const interval = setInterval(updateTime, 30000);
    return () => clearInterval(interval);
  }, []);

  const scrollToTop = () => {
    if (lenis) {
      lenis.scrollTo(0, { duration: 1.8 });
    } else {
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  return (
    <footer className="mt-20 md:mt-28 border-t border-line bg-paper">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 py-12 flex flex-col gap-8 md:flex-row md:items-center md:justify-between">
        <div className="flex flex-col gap-1.5">
          <p className="font-display text-2xl tracking-tight text-ink">{name}</p>
          <p className="font-mono text-[11px] uppercase tracking-[0.2em] text-muted">
            Full-Stack & Interactive Web Engineering
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm text-muted">
          <span className="inline-flex items-center gap-2">
            <MapPin size={14} className="text-accent" />
            Philippines
          </span>
          <span className="font-mono text-xs tabular-nums" suppressHydrationWarning>
            {time || "--:-- PHT"}
          </span>
          <button
            type="button"
            onClick={scrollToTop}
            data-cursor="OPEN"
            className="group inline-flex items-center gap-2 border border-line px-4 py-2 font-mono text-[11px] uppercase tracking-[0.18em] text-ink transition-colors hover:border-accent hover:text-accent"
          >
            Top
            <ArrowUp
              size={13}
              className="transition-transform duration-200 group-hover:-translate-y-0.5"
            />
          </button>
        </div>
      </div>

      <div className="border-t border-line/60">
        <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 py-5 flex flex-col sm:flex-row items-center justify-between gap-2 font-mono text-[10px] uppercase tracking-[0.2em] text-muted">
          <p>© {new Date().getFullYear()} {name}</p>
          <p>Available for selected work</p>
        </div>
      </div>
    </footer>
  );
}

export function ContactSection({
  contacts,
  displayName
}: {
  contacts: ContactSettings | null;
  displayName?: string | null;
}) {
  return (
    <section id="contact" className="w-full bg-paper pt-20 md:pt-28">
      <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14">
        <div className="mb-14 md:mb-20 border-b border-line pb-10">
          <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-4">
            05 / Contact
          </p>
          <h2 className="font-display font-semibold text-[clamp(2.6rem,6.5vw,5.75rem)] leading-[0.95] tracking-[-0.035em] text-ink">
            <MaskedReveal text={"Let's build\nsomething remarkable."} highlightWord="remarkable." />
          </h2>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 flex flex-col gap-8">
            <p className="text-base leading-relaxed text-muted max-w-[44ch]">
              Available for software engineering roles, selected freelance commissions, and technical collaborations. Send a note and I will respond promptly.
            </p>

            {contacts && (
              <div className="border-t border-line">
                {socialLinks.map(({ key, label, icon: Icon }) => {
                  const href = contacts[key];
                  if (!href) return null;
                  return (
                    <a
                      key={key}
                      href={href}
                      target="_blank"
                      rel="noreferrer"
                      data-cursor="OPEN"
                      className="group flex items-center justify-between border-b border-line py-4 text-ink transition-colors hover:text-accent"
                    >
                      <span className="inline-flex items-center gap-3 text-sm font-medium">
                        <Icon size={17} className="text-muted group-hover:text-accent transition-colors" />
                        {label}
                      </span>
                      <ArrowUpRight
                        size={16}
                        className="text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                      />
                    </a>
                  );
                })}
                {contacts.resume_url && (
                  <a
                    href={contacts.resume_url}
                    target="_blank"
                    rel="noreferrer"
                    data-cursor="OPEN"
                    className="group flex items-center justify-between border-b border-line py-4 text-ink transition-colors hover:text-accent"
                  >
                    <span className="inline-flex items-center gap-3 text-sm font-medium">
                      <Download size={17} className="text-muted group-hover:text-accent transition-colors" />
                      Download Résumé
                    </span>
                    <ArrowUpRight
                      size={16}
                      className="text-muted transition-transform duration-200 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 group-hover:text-accent"
                    />
                  </a>
                )}
              </div>
            )}
          </div>

          <div className="lg:col-span-7">
            <ContactForm />
          </div>
        </div>
      </div>

      <Footer displayName={displayName} />
    </section>
  );
}
