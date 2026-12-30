import type { Metadata, Viewport } from "next";
import { getPortfolioData } from "@/lib/data";
import { getHistories, getLanguages, siteStack } from "@/lib/evidence";
import { getStarredRepos } from "@/lib/github";
import { getSiteUrl } from "@/lib/site";
import { JsonLd } from "@/components/json-ld";
import { PublicPortfolio } from "@/components/public/public-portfolio";
import { VisitorTracker } from "@/components/public/visitor-tracker";

export const revalidate = 300;

export const metadata: Metadata = {
  alternates: { canonical: "/" }
};

/* the bar of a phone's browser takes the colour of the page */
export const viewport: Viewport = { themeColor: "#06080d" };

export default async function Home() {
  const data = await getPortfolioData();
  const { config, contacts } = data;
  const repos = await getStarredRepos(contacts?.github_url);
  const [histories, languages] = await Promise.all([getHistories(data, repos), getLanguages(data, repos)]);

  return (
    <>
      <JsonLd
        data={{
          "@context": "https://schema.org",
          "@type": "Person",
          name: config?.display_name || "John Lyold Lozada",
          url: getSiteUrl(),
          image: config?.avatar_url ?? undefined,
          description: config?.hero_kicker ?? undefined,
          sameAs: [contacts?.github_url, contacts?.linkedin_url, contacts?.facebook_url].filter(Boolean)
        }}
      />
      <VisitorTracker />
      <PublicPortfolio data={data} repos={repos} histories={histories} languages={languages} madeWith={siteStack} />
    </>
  );
}
