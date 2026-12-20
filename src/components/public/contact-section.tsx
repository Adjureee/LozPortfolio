"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowUp, ArrowUpRight, Download, Facebook, Github, Linkedin } from "lucide-react";
import type { ContactSettings } from "@/lib/types";
import { ContactForm } from "@/components/public/contact-form";

const socialLinks = [
  { key: "github_url", label: "GitHub", icon: Github },
  { key: "linkedin_url", label: "LinkedIn", icon: Linkedin },
  { key: "facebook_url", label: "Facebook", icon: Facebook }
] as const;

function Footer() {
  const [time, setTime] = useState("");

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

  return (
    <footer className="mt-24 border-t border-line py-10">
      <div className="mx-auto max-w-7xl px-6 md:px-10 flex flex-col gap-6 md:flex-row md:items-center md:justify-between text-sm text-muted">
        <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
          <span className="font-medium text-ink">John Lyold Lozada</span>
          <span>Philippines</span>
          <span className="tabular-nums" suppressHydrationWarning>
            {time || "--:-- PHT"}
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-6">
          <Link
            href="/os-showcase"
            className="transition-colors hover:text-accent"
          >
            Retro OS Experiment
          </Link>
          <button
            type="button"
            onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
            className="group inline-flex items-center gap-2 transition-colors hover:text-ink"
          >
            <span>Back to top</span>
            <ArrowUp
              size={15}
              className="transition-transform duration-200 group-hover:-translate-y-0.5"
            />
          </button>
        </div>
      </div>
    </footer>
  );
}

export function ContactSection({ contacts }: { contacts: ContactSettings | null }) {
  return (
    <section id="contact" className="w-full pt-20 md:pt-28">
      <div className="mx-auto max-w-7xl px-6 md:px-10">
        <h2 className="font-display text-[clamp(2.5rem,6vw,5rem)] font-medium leading-[0.98] tracking-[-0.035em] text-ink max-w-[14ch] mb-14">
          Let&apos;s build something together.
        </h2>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 items-start">
          <div className="lg:col-span-5 flex flex-col gap-8">
            <p className="text-base leading-relaxed text-muted max-w-[44ch]">
              Open to software engineering internships, freelance builds, and technical collaborations. Send a message and I will respond promptly.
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
                      className="group flex items-center justify-between border-b border-line py-4 text-base text-ink transition-colors hover:text-accent"
                    >
                      <span className="flex items-center gap-3 font-medium">
                        <Icon size={18} className="text-muted transition-colors group-hover:text-accent" />
                        {label}
                      </span>
                      <ArrowUpRight
                        size={17}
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
                    className="group flex items-center justify-between border-b border-line py-4 text-base text-ink transition-colors hover:text-accent"
                  >
                    <span className="flex items-center gap-3 font-medium">
                      <Download size={18} className="text-muted transition-colors group-hover:text-accent" />
                      Download Resume
                    </span>
                    <ArrowUpRight
                      size={17}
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

      <Footer />
    </section>
  );
}
