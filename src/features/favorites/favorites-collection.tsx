"use client";

import { ArrowLeft, Bookmark } from "lucide-react";
import Link from "next/link";
import { useRef, useState } from "react";
import { ContentCard } from "@/components/content/content-card";
import { ContentFilters, type Filter } from "@/components/content/content-filters";
import { EmptyState } from "@/components/content/content-states";
import { submitSearch } from "@/features/search/search-state";
import { usePersistenceReady } from "../persistence/persistence-controller";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { selectFavoriteCount, selectFavoritesByType } from "./favorites-slice";

export function FavoritesCollection() {
  const ready = usePersistenceReady();
  const dispatch = useAppDispatch();
  const [filter, setFilter] = useState<Filter>("all");
  const total = useAppSelector(selectFavoriteCount);
  const entries = useAppSelector(state => selectFavoritesByType(state, filter));
  const heading = useRef<HTMLHeadingElement>(null);

  if (!ready) return <p role="status">Loading favorites…</p>;

  return (
    <section aria-labelledby="saved-items">
      <h2 id="saved-items" className="section-heading" ref={heading} tabIndex={-1}>Saved items</h2>
      <div className="feed-toolbar">
        <ContentFilters filter={filter} setFilter={setFilter} shortLabel />
        <p role="status" className="feed-count">Showing {entries.length} of {total} saved</p>
      </div>
      {!total ? (
        <EmptyState title="No favorites yet" icon={Bookmark}
          description="Use the bookmark button on a story, movie or post to save it here.">
          <Link href="/" className="action-link" onClick={event => {
            if (!event.defaultPrevented && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey) {
              dispatch(submitSearch(""));
            }
          }}>
            <ArrowLeft size={17} aria-hidden="true" /> Back to your feed
          </Link>
        </EmptyState>
      ) : !entries.length ? (
        <EmptyState title="No favorites in this category" icon={Bookmark}
          description="Your saved items are in other categories.">
          <button className="action-link" type="button" onClick={() => {
            setFilter("all");
            heading.current?.focus();
          }}>Show all favorites</button>
        </EmptyState>
      ) : (
        <ul className="content-grid">
          {entries.map(({ item }) => (
            <li key={item.id}>
              <ContentCard item={item} onRemove={() => heading.current?.focus()} />
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}
