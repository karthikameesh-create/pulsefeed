"use client";

import { Film, Layers, MessageSquare, Newspaper } from "lucide-react";
import { useState, type ReactNode } from "react";
import { EmptyState } from "@/components/content/content-states";
import type { ContentItem } from "@/types/content";

const filters = [
  { value: "all", label: "All content", Icon: Layers },
  { value: "news", label: "News", Icon: Newspaper },
  { value: "movie", label: "Movies", Icon: Film },
  { value: "social", label: "Social", Icon: MessageSquare },
] as const;

type Filter = (typeof filters)[number]["value"];

export function FeedFilters({ entries }: {
  entries: readonly { id: string; type: ContentItem["type"]; featured: boolean; card: ReactNode }[];
}) {
  const [filter, setFilter] = useState<Filter>("all");
  const visible = entries.filter(({ type }) => filter === "all" || type === filter);

  return (
    <section aria-label="Personalized feed">
      <div className="feed-toolbar">
        <div className="filter-group" role="group" aria-label="Filter by content type">
          {filters.map(({ value, label, Icon }) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              <Icon size={15} aria-hidden="true" />
              {label}
            </button>
          ))}
        </div>
        <p role="status" className="feed-count">{visible.length} {visible.length === 1 ? "item" : "items"}</p>
      </div>
      {visible.length ? (
        <section aria-labelledby="feed-items">
          <h2 id="feed-items" className="sr-only">Feed items</h2>
          <ul className="content-grid">
            {visible.map(({ id, featured, card }) => (
              <li key={id} className={featured ? "featured-entry" : undefined}>
                {card}
              </li>
            ))}
          </ul>
        </section>
      ) : (
        <EmptyState title="No items in this filter" description="Choose another content type to explore the sample feed." />
      )}
    </section>
  );
}
