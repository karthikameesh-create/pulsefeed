import type { Metadata } from "next";
import { ArrowLeft, Bookmark } from "lucide-react";
import Link from "next/link";
import { EmptyState } from "@/components/content/content-states";
import { PageIntro } from "@/components/dashboard/page-intro";

export const metadata: Metadata = { title: "Favorites" };

export default function FavoritesPage() {
  return (
    <>
      <PageIntro title="Favorites" description="A place for the stories, films, and posts you want to revisit." />
      <EmptyState
        title="Saving is coming soon"
        description="Once saving is available, your bookmarked stories, movies, and posts will appear here."
        icon={Bookmark}
      >
        <Link href="/" className="action-link"><ArrowLeft size={17} aria-hidden="true" /> Back to your feed</Link>
      </EmptyState>
    </>
  );
}
