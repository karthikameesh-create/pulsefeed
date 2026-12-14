import type { Metadata } from "next";
import { PageIntro } from "@/components/dashboard/page-intro";
import { FavoritesCollection } from "@/features/favorites/favorites-collection";

export const metadata: Metadata = { title: "Favorites" };

export default function FavoritesPage() {
  return (
    <>
      <PageIntro title="Favorites" description="Saved for this session, newest first. Refreshing clears your bookmarks." />
      <FavoritesCollection />
    </>
  );
}
