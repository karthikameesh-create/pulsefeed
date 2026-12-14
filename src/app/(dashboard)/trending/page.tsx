import type { Metadata } from "next";
import { ContentCard } from "@/components/content/content-card";
import { PageIntro } from "@/components/dashboard/page-intro";
import { sampleTrending } from "@/features/feed/fixtures";

export const metadata: Metadata = { title: "Trending" };

export default function TrendingPage() {
  return (
    <>
      <PageIntro
        title="Trending"
        description="An editorial selection of six stories, films, and conversations from this sample collection."
        sample
      />
      <section aria-labelledby="trending-selection">
        <h2 id="trending-selection" className="section-heading">Editor’s selection</h2>
        <ul className="content-grid">
          {sampleTrending.map((item) => <li key={item.id}><ContentCard item={{ ...item, sample: true }} /></li>)}
        </ul>
      </section>
    </>
  );
}
