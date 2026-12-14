import type { Metadata } from "next";
import { PageIntro } from "@/components/dashboard/page-intro";
import { TrendingSections } from "@/features/trending/trending-sections";

export const metadata: Metadata = { title: "Trending" };

export default function TrendingPage() {
  return (
    <>
      <PageIntro title="Trending" description="Explore headlines, movies and discussions beyond your For You preferences." />
      <TrendingSections />
    </>
  );
}
