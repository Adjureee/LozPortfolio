import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Github } from "lucide-react";
import { createClient } from "@/lib/supabase/server";
import { ThemeToggle } from "@/components/theme/theme-toggle";
import { CustomCursor } from "@/components/public/custom-cursor";
import { LightboxImage } from "@/components/public/lightbox-image";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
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

export default async function ProjectPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const supabase = await createClient();
  const { data: project } = await supabase.from("projects").select("*").eq("id", id).single();

  if (!project) notFound();

  return (
    <main className="relative min-h-screen bg-paper text-ink custom-cursor-active selection:bg-accent selection:text-paper">
      <CustomCursor />

      <header className="fixed top-0 inset-x-0 z-[100] border-b border-line bg-paper/85 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between px-6 py-4 md:px-10">
          <Link
            href="/#projects"
            className="group inline-flex items-center gap-2 text-sm font-medium text-muted transition-colors hover:text-ink"
          >
            <ArrowLeft size={16} className="transition-transform duration-200 group-hover:-translate-x-0.5" />
            Back to work
          </Link>
          <ThemeToggle />
        </div>
      </header>

      <article className="pt-28 pb-24 md:pt-36">
        <header className="mx-auto max-w-7xl px-6 md:px-10 mb-14 md:mb-20 border-b border-line pb-12">
          <h1 className="font-display text-[clamp(2.75rem,7vw,6rem)] font-medium leading-[0.95] tracking-[-0.04em] text-ink max-w-[16ch]">
            {project.title}
          </h1>

          <div className="mt-8 flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm text-muted tabular-nums">
              {project.academic_year && <span>{project.academic_year}</span>}
              {project.tech_stack && project.tech_stack.length > 0 && (
                <span>{project.tech_stack.join(" · ")}</span>
              )}
            </div>

            {project.project_url && (
              <a
                href={project.project_url}
                target="_blank"
                rel="noreferrer"
                className="inline-flex w-fit items-center gap-2.5 bg-ink text-paper px-5 py-3 text-sm font-medium transition-colors duration-200 hover:bg-accent hover:text-white"
              >
                <Github size={16} />
                View source code
              </a>
            )}
          </div>
        </header>

        {project.image_url && (
          <div className="mx-auto max-w-7xl px-6 md:px-10 mb-20">
            <LightboxImage
              src={project.image_url}
              alt={project.title}
              containerClassName="relative w-full aspect-[16/10] md:aspect-[16/9] overflow-hidden border border-line bg-surface"
              imageClassName="object-contain"
              priority
            />
          </div>
        )}

        <div className="mx-auto max-w-7xl px-6 md:px-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 lg:gap-16 border-b border-line pb-20 mb-20">
            <div className="lg:col-span-4">
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink mb-4">
                Overview
              </h2>
              <p className="text-base leading-relaxed text-muted max-w-[44ch]">
                {project.description}
              </p>
            </div>

            <div className="lg:col-span-8">
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink mb-4">
                Project story
              </h2>
              {project.content ? (
                <div className="space-y-5 text-base leading-relaxed text-ink/90 max-w-[65ch]">
                  {project.content
                    .split("\n")
                    .filter((p: string) => p.trim() !== "")
                    .map((paragraph: string, i: number) => (
                      <p key={i}>{paragraph}</p>
                    ))}
                </div>
              ) : (
                <p className="text-base text-muted">No detailed story provided.</p>
              )}
            </div>
          </div>

          {project.gallery_urls && project.gallery_urls.length > 0 && (
            <div className="mb-20">
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink mb-8">
                Gallery
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {project.gallery_urls.map((url: string, index: number) => (
                  <LightboxImage
                    key={index}
                    src={url}
                    alt={`${project.title} gallery image ${index + 1}`}
                    containerClassName={`group relative w-full overflow-hidden border border-line bg-surface ${
                      index % 3 === 0 ? "md:col-span-2 aspect-[21/9]" : "aspect-[4/3]"
                    }`}
                    imageClassName="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                  />
                ))}
              </div>
            </div>
          )}

          {project.team_photo_urls && project.team_photo_urls.length > 0 && (
            <div className="mb-20">
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink mb-8">
                The team
              </h2>
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                {project.team_photo_urls.map((url: string, index: number) => {
                  const isSingle = project.team_photo_urls.length === 1;
                  const isWide = index % 3 === 0;
                  return (
                    <LightboxImage
                      key={index}
                      src={url}
                      alt={`Team group photo ${index + 1}`}
                      containerClassName={`group relative w-full overflow-hidden border border-line bg-surface ${
                        isSingle
                          ? "md:col-span-2 aspect-video md:aspect-[2/1]"
                          : isWide
                          ? "md:col-span-2 aspect-video md:aspect-[21/9]"
                          : "aspect-[4/3]"
                      }`}
                      imageClassName="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                    />
                  );
                })}
              </div>
              {project.team_photo_names && (
                <p className="mt-6 text-sm text-muted">{project.team_photo_names}</p>
              )}
            </div>
          )}

          {project.contributors_data && project.contributors_data.length > 0 && (
            <div>
              <h2 className="font-display text-2xl font-medium tracking-tight text-ink mb-8">
                Contributors
              </h2>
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
                          className="object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03]"
                        />
                      </div>
                      <p className="font-display text-base font-medium text-ink">
                        {contributor.name}
                      </p>
                    </div>
                  )
                )}
              </div>
            </div>
          )}
        </div>
      </article>
    </main>
  );
}
