import type { Metadata } from "next";
import { FeedFilters } from "@/features/feed/feed-filters";

export const metadata: Metadata = { title: "For You" };

export default function FeedPage() {
  return <FeedFilters />;
}
