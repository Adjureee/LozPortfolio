import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Github } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { CustomCursor } from "@/components/public/custom-cursor";
import { LightboxImage } from "@/components/public/lightbox-image";
import { PaperGrain } from "@/components/public/paper-grain";

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const supabase = await createClient();
  const { data: project } = await supabase
    .from("projects")
    .select("title, description, image_url")
    .eq("id", id)
    .maybeSingle();

  if (!project) {
    return { title: "Project Not Found" };
  }

  return {
    title: project.title,
    description: project.description || "Project case study",
    openGraph: {
      title: project.title,
      description: project.description || "Project case study",
      images: project.image_url ? [{ url: project.image_url }] : undefined
    }
  };
}

export default async function ProjectPage({
  params
}: {
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const supabase = await createClient();
  const [{ data: project }, { data: allProjects }] = await Promise.all([
    supabase.from("projects").select("*").eq("id", id).single(),
    supabase
      .from("projects")
      .select("id, title, academic_year, image_url")
      .order("created_at", { ascending: false })
  ]);

  if (!project) notFound();

  const list = allProjects ?? [];
  const currentIdx = list.findIndex((p) => p.id === project.id);
  const nextProject =
    list.length > 1 && currentIdx !== -1
      ? list[(currentIdx + 1) % list.length]
      : null;

  return (
    <main className="relative min-h-screen bg-paper text-ink custom-cursor-active selection:bg-accent selection:text-paper overflow-x-clip">
      <CustomCursor />
      <PaperGrain />

      {/* Header */}
      <header className="fixed top-0 inset-x-0 z-[100] border-b border-line bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-[1440px] items-center justify-between px-5 md:px-10 lg:px-14 h-16 md:h-20">
          <Link
            href="/#projects"
            data-cursor="OPEN"
            className="group inline-flex items-center gap-2.5 font-mono text-xs uppercase tracking-[0.18em] text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft
              size={15}
              className="transition-transform duration-200 group-hover:-translate-x-1"
            />
            Back to work
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <article className="pt-28 md:pt-36 pb-20">
        {/* Editorial Title & Metadata Strip */}
        <header className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 mb-12 md:mb-16">
          <h1 className="font-display font-semibold text-[clamp(2.6rem,6.8vw,6rem)] leading-[0.96] tracking-[-0.035em] text-ink max-w-[16ch]">
            {project.title}
          </h1>

          <div className="mt-10 grid grid-cols-1 md:grid-cols-12 gap-6 border-y border-line py-5 items-center">
            <div className="md:col-span-3">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted mb-1">
                Year
              </p>
              <p className="text-sm font-medium text-ink tabular-nums">
                {project.academic_year || "—"}
              </p>
            </div>
            <div className="md:col-span-6">
              <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-muted mb-1">
                Stack
              </p>
              <p className="text-sm font-medium text-ink">
                {project.tech_stack && project.tech_stack.length > 0
                  ? project.tech_stack.join(" · ")
                  : "—"}
              </p>
            </div>
            <div className="md:col-span-3 flex md:justify-end">
              {project.project_url && (
                <a
                  href={project.project_url}
                  target="_blank"
                  rel="noreferrer"
                  data-cursor="OPEN"
                  className="inline-flex items-center gap-2.5 rounded-full bg-ink text-paper px-5 py-2.5 text-xs font-medium uppercase tracking-[0.14em] transition-colors hover:bg-accent hover:text-zinc-950"
                >
                  <Github size={15} />
                  Source Code
                </a>
              )}
            </div>
          </div>
        </header>

        {/* Full-Width Hero Frame */}
        {project.image_url && (
          <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 mb-16 md:mb-24">
            <LightboxImage
              src={project.image_url}
              alt={project.title}
              containerClassName="relative w-full aspect-[16/9] overflow-hidden border border-line bg-surface"
              imageClassName="object-contain"
              sizes="100vw"
              priority
            />
          </div>
        )}

        {/* Sticky Overview Rail + Editorial Narrative */}
        <div className="mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 border-b border-line pb-20 mb-20">
            <div className="lg:col-span-4">
              <div className="lg:sticky lg:top-28">
                <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-4">
                  Overview
                </p>
                <p className="text-lg md:text-xl leading-relaxed text-ink/90 max-w-[42ch]">
                  {project.description}
                </p>
              </div>
            </div>

            <div className="lg:col-span-8">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-4">
                Case Study
              </p>
              {project.content ? (
                <div className="editorial-prose text-base md:text-lg leading-[1.75] text-ink/85 max-w-[65ch]">
                  {project.content
                    .split("\n")
                    .filter((p: string) => p.trim() !== "")
                    .map((paragraph: string, i: number) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                </div>
              ) : (
                <p className="text-base text-muted">No detailed case study provided.</p>
              )}
            </div>
          </div>

          {/* Asymmetric Gallery */}
          {project.gallery_urls && project.gallery_urls.length > 0 && (
            <section className="mb-20 md:mb-24">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-8 border-b border-line pb-3">
                Gallery
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {project.gallery_urls.map((url: string, index: number) => (
                  <LightboxImage
                    key={index}
                    src={url}
                    alt={`${project.title} gallery image ${index + 1}`}
                    containerClassName={`group relative w-full overflow-hidden border border-line bg-surface ${
                      index % 3 === 0 ? "md:col-span-2 aspect-[21/9]" : "aspect-[4/3]"
                    }`}
                    imageClassName="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                    sizes={index % 3 === 0 ? "95vw" : "48vw"}
                  />
                ))}
              </div>
            </section>
          )}

          {/* Team Photos */}
          {project.team_photo_urls && project.team_photo_urls.length > 0 && (
            <section className="mb-20 md:mb-24">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-8 border-b border-line pb-3">
                Team
              </p>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {project.team_photo_urls.map((url: string, index: number) => {
                  const isSingle = project.team_photo_urls.length === 1;
                  const isWide = index % 3 === 0;
                  return (
                    <LightboxImage
                      key={index}
                      src={url}
                      alt={`Team photo ${index + 1}`}
                      containerClassName={`group relative w-full overflow-hidden border border-line bg-surface ${
                        isSingle
                          ? "md:col-span-2 aspect-[2/1]"
                          : isWide
                          ? "md:col-span-2 aspect-[21/9]"
                          : "aspect-[4/3]"
                      }`}
                      imageClassName="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                      sizes={isSingle || isWide ? "95vw" : "48vw"}
                    />
                  );
                })}
              </div>
              {project.team_photo_names && (
                <p className="mt-5 font-mono text-xs uppercase tracking-[0.16em] text-muted">
                  {project.team_photo_names}
                </p>
              )}
            </section>
          )}

          {/* Contributors Grid */}
          {project.contributors_data && project.contributors_data.length > 0 && (
            <section className="mb-12">
              <p className="font-mono text-[11px] uppercase tracking-[0.22em] text-muted mb-8 border-b border-line pb-3">
                Contributors
              </p>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-6">
                {project.contributors_data.map(
                  (contributor: { name: string; image_url: string }, index: number) => (
                    <div key={index} className="flex flex-col">
                      <div className="group relative w-full aspect-[3/4] overflow-hidden border border-line bg-surface mb-3">
                        <Image
                          src={contributor.image_url}
                          alt={contributor.name}
                          fill
                          sizes="(max-width: 768px) 50vw, 25vw"
                          className="object-cover transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.03]"
                        />
                      </div>
                      <p className="font-display font-semibold text-lg tracking-[-0.02em] text-ink leading-tight">
                        {contributor.name}
                      </p>
                    </div>
                  )
                )}
              </div>
            </section>
          )}
        </div>
      </article>

      {/* Editorial Next Project Preview Spread */}
      {nextProject && (
        <section className="border-t border-line bg-surface/60">
          <Link
            href={`/project/${nextProject.id}`}
            data-cursor="VIEW"
            className="group mx-auto max-w-[1440px] px-5 md:px-10 lg:px-14 py-16 md:py-24 grid grid-cols-1 md:grid-cols-12 gap-8 items-center"
          >
            <div className="md:col-span-7">
              <p className="font-mono text-[11px] uppercase tracking-[0.24em] text-muted mb-3">
                Next Case Study{nextProject.academic_year ? ` · ${nextProject.academic_year}` : ""}
              </p>
              <h2 className="font-display font-semibold text-3xl sm:text-4xl md:text-6xl leading-[0.98] tracking-[-0.035em] text-ink transition-colors group-hover:text-accent">
                {nextProject.title}
              </h2>
              <span className="mt-6 inline-flex items-center gap-3 font-mono text-xs uppercase tracking-[0.2em] text-accent">
                Explore project
                <ArrowRight
                  size={16}
                  className="transition-transform duration-300 group-hover:translate-x-2"
                />
              </span>
            </div>

            {nextProject.image_url && (
              <div className="md:col-span-5 relative aspect-[16/10] w-full overflow-hidden border border-line bg-paper">
                <Image
                  src={nextProject.image_url}
                  alt={nextProject.title}
                  fill
                  sizes="(max-width: 768px) 92vw, 40vw"
                  className="object-cover object-left-top transition-transform duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] group-hover:scale-[1.04]"
                />
              </div>
            )}
          </Link>
        </section>
      )}
    </main>
  );
}
