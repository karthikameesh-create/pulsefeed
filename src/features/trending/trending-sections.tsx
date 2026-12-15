"use client";

import { z } from "zod";
import { ContentCard } from "@/components/content/content-card";
import { ContentError, ContentSkeleton } from "@/components/content/content-states";
import { contentApi } from "@/services/content-api";

const sections = [
  ["newsapi", "Recent headlines", "General headlines in publication order when dates are available."],
  ["tmdb", "Trending movies this week", "In TMDB’s weekly trending order."],
  ["social", "High-engagement discussions", "Posts and engagement counts are simulated. Each like counts once, each comment twice and each share three times."],
] as const;

const disabled = "News is unavailable in the current configuration. NewsAPI Developer access is limited to local development. Public use requires appropriate licensing.";
const disabledOnFailure = z.object({
  status: z.literal(503),
  data: z.object({ sections: z.object({ newsapi: z.object({ error: z.literal("disabled") }) }) }),
});

export function TrendingSections() {
  const { data, isFetching, error, refetch } = contentApi.useGetTrendingQuery();
  if (!data && error) {
    return <ContentError onRetry={refetch} description={disabledOnFailure.safeParse(error).success
      ? disabled + " Movies and discussions couldn’t load. Try again to reload them."
      : "Trending is temporarily unavailable. Try again to reload the sections."} />;
  }
  return (
    <>
      <p role="status" className="sr-only">
        {isFetching ? data ? "Refreshing Trending…" : "Loading Trending…" : "Trending loaded"}
      </p>
      {error && <p role="alert" className="feed-notice">Refresh failed. Showing the last available results.</p>}
      {sections.map(([key, title, description]) => {
        const section = data?.sections[key];
        return (
          <section key={key} aria-labelledby={key} aria-busy={isFetching} className="mb-10">
            <h2 id={key} className="section-heading">{title}</h2>
            <p className="feed-count mb-4">
              {section?.status === "success" && <span role="status">{section.items.length} loaded · </span>}
              {description}
            </p>
            {!section ? (
              <div className="content-grid">{[1, 2, 3].map(i => <ContentSkeleton key={i} />)}</div>
            ) : section.status === "failed" ? (
              section.error === "disabled" ? <p className="feed-notice" role="status">{disabled}</p> :
              <div className="feed-notice">
                <p role="alert">{title} couldn’t load.</p>
                <button type="button" className="action-link" disabled={isFetching} onClick={() => refetch()}
                  aria-label={`Retry ${title}`}>Try again</button>
              </div>
            ) : section.items.length ? (
              <ul className="content-grid">
                {section.items.map(item => <li key={item.id}><ContentCard item={item} /></li>)}
              </ul>
            ) : <p role="status" className="feed-notice">This source returned no suitable items.</p>}
          </section>
        );
      })}
    </>
  );
}
