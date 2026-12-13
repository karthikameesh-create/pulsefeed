import type { Metadata } from "next";
import { PageIntro } from "@/components/dashboard/page-intro";
import { FeedFilters } from "@/features/feed/feed-filters";

export const metadata: Metadata = { title: "For You" };

export default function FeedPage() {
  return (
    <>
      <PageIntro
        title="Your daily pulse."
        description="Explore a mix of news, movies, and simulated social posts in one feed."
      />
      <FeedFilters />
    </>
  );
}
