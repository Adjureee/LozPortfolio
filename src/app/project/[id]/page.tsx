import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { getPortfolioData, getProject } from "@/lib/data";
import { getStarredRepos } from "@/lib/github";
import { getSiteUrl } from "@/lib/site";
import { JsonLd } from "@/components/json-ld";
import { CommandMenu } from "@/components/public/command-menu";
import { Bar } from "@/components/signal/bar";
import { byYear, hashOf, linkLabel, placesOf, unitsOf } from "@/components/signal/model";
import { Shots } from "@/components/signal/shots";
import "@/components/signal/signal.css";

export const revalidate = 300;

// Render each case study on first visit, then serve it from cache
export function generateStaticParams() {
  return [];
}

export async function generateMetadata({
  params
}: {
  params: Promise<{ id: string }>;
}): Promise<Metadata> {
  const { id } = await params;
  const project = await getProject(id);

  if (!project) {
    return { title: "Project Not Found" };
  }

  return {
    title: project.title,
    description: project.description || "Project case study",
    alternates: { canonical: `/project/${project.id}` },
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
  const [project, data] = await Promise.all([getProject(id), getPortfolioData()]);

  if (!project) notFound();

  const { config, contacts } = data;
  const repos = await getStarredRepos(contacts?.github_url);
  const list = byYear(data.projects), places = placesOf(data, repos);
  const [unit] = unitsOf([project], []);
  const screens = unit.media.filter((m) => m.group === "Screens"), people = unit.media.filter((m) => m.group === "Team");
  const story = project.content?.split("\n").filter((p) => p.trim() !== "") ?? [];
  const next = list.length > 1 ? list[(list.findIndex((p) => p.id === project.id) + 1) % list.length] : null;

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "CreativeWork",
          name: project.title,
          description: project.description ?? undefined,
          url: `${getSiteUrl()}/project/${project.id}`,
          image: project.image_url ?? undefined,
          keywords: project.tech_stack?.join(", ") || undefined,
          sameAs: project.project_url ?? undefined
        }}
      />
      {/* the same page as the home page has for a device without the picture */}
      <div className="sg sg-case" data-state="off">
        <Bar away name={config?.display_name?.trim() || "John Lyold Lozada"} places={places} at="projects" />
        <main className="sg-words">
          <article className="sg-place">
            <header className="sg-intro">
              <div>
                <p className="sg-back"><Link href="/#projects">All projects</Link><span>{unit.ring}</span></p>
                <h1>{unit.title}</h1>
                {unit.text && <p className="sg-lead">{unit.text}</p>}
                {unit.tech.length > 0 && <p className="sg-dim">{unit.tech.join(", ")}</p>}
                {(unit.url || unit.repo) && <p className="sg-actions">
                  {unit.url && <a href={unit.url} target="_blank" rel="noopener noreferrer" className="sg-button sg-main">{linkLabel(unit.url)}</a>}
                  {unit.repo && <Link href={`/${hashOf({ place: "projects", unit: unit.id })}`} className="sg-button">See its files and commits</Link>}
                </p>}
              </div>
              {screens.length > 0 && <Shots title={unit.title} shots={screens} part="first" />}
            </header>
            {story.length > 0 && <section><h2>Case study</h2><div className="sg-story">{story.map((p, i) => <p key={i}>{p}</p>)}</div></section>}
            {screens.length > 1 && <section className="sg-wide"><h2>Screens</h2><Shots title={unit.title} shots={screens} part="rest" /></section>}
            {(people.length > 0 || unit.team) && (
              <section>
                <h2>Team</h2>
                <div className="sg-people">
                  {unit.team && <p>{unit.team}</p>}
                  {people.length > 0 && <Shots title={unit.title} shots={people} />}
                </div>
              </section>
            )}
            {next && <nav className="sg-rows sg-next" aria-label="Next project"><Link href={`/project/${next.id}`}><strong>{next.title}</strong><span>Next project, {next.academic_year}</span></Link></nav>}
          </article>
        </main>
      </div>
      <CommandMenu projects={list} contacts={contacts} places={places} />
    </>
  );
}
