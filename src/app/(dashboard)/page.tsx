import type { Metadata } from "next";
import { ContentCard } from "@/components/content/content-card";
import { PageIntro } from "@/components/dashboard/page-intro";
import { FeedFilters } from "@/features/feed/feed-filters";
import { featuredArticle, sampleFeed } from "@/features/feed/fixtures";

export const metadata: Metadata = { title: "For You" };

export default function FeedPage() {
  return (
    <>
      <PageIntro
        title="Your daily pulse."
        description="Explore a curated mix of news, movies, and conversations in one feed."
        sample
      />
      <FeedFilters
        entries={sampleFeed.map((item) => {
          const featured = item.id === featuredArticle.id;
          return { id: item.id, type: item.type, featured, card: <ContentCard item={item} featured={featured} /> };
        })}
      />
    </>
  );
}
