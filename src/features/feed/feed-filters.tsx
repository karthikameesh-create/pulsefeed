"use client";

import { skipToken } from "@reduxjs/toolkit/query";
import { PageIntro } from "@/components/dashboard/page-intro";
import { Film, Layers, MessageSquare, Newspaper } from "lucide-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { ContentError, ContentSkeleton, EmptyState } from "@/components/content/content-states";
import type { ContentItem } from "@/types/content";
import { ContentCard } from "@/components/content/content-card";
import { contentApi, type FeedPage } from "@/services/content-api";
import Link from "next/link";
import { useAppSelector } from "@/store/hooks";
import { selectEnabledContentTypes, selectPreferredNewsCategory, selectSelectedInterests } from "../preferences/preferences-slice";
import { feedArgs } from "./preferences";
import { z } from "zod";

const filters = [
  { value: "all", label: "All content", Icon: Layers },
  { value: "news", label: "News", Icon: Newspaper },
  { value: "movie", label: "Movies", Icon: Film },
  { value: "social", label: "Social", Icon: MessageSquare },
] as const;

type Filter = (typeof filters)[number]["value"];

const unavailable = z.object({
  status: z.literal(503),
  data: z.object({
    status: z.literal("error"),
    error: z.literal("unavailable"),
    providers: z.object({
      newsapi: z.object({ status: z.string(), error: z.string().optional() }),
      tmdb: z.object({ status: z.string() }),
      social: z.object({ status: z.string() }),
    }),
  }),
});

function sourceStatus(providers: FeedPage["providers"] | z.infer<typeof unavailable>["data"]["providers"]) {
  const { newsapi, tmdb, social } = providers;
  const disabled = newsapi.status === "failed" && "error" in newsapi && newsapi.error === "disabled";
  const failed = [
    newsapi.status === "failed" && !disabled && "News",
    tmdb.status === "failed" && "Movies (TMDB)",
    social.status === "failed" && "Social",
  ].filter(Boolean);
  return {
    retryable: failed.length > 0,
    disabledOnly: disabled && !failed.length,
    message: [
      disabled && "News is unavailable in the current configuration.",
      failed.length && `Temporarily unavailable — ${failed.join(", ")}.`,
    ].filter(Boolean).join(" "),
  };
}

function collect(pages: FeedPage[] = []) {
  const items = new Map<string, ContentItem>();
  let added = false;
  for (const page of pages) {
    const before = items.size;
    for (const item of page.items) {
      if (!items.has(item.id)) items.set(item.id, item);
    }
    added = items.size > before;
  }
  return { visible: [...items.values()], added };
}

export function FeedFilters() {
  const q = useAppSelector(state => state.search);
  const feedFilter = useState<Filter>("all");
  const searchFilter = useState<Filter>("all");
  const [filter, setFilter] = q ? searchFilter : feedFilter;
  const category = useAppSelector(selectPreferredNewsCategory);
  const enabled = useAppSelector(selectEnabledContentTypes);
  const interests = useAppSelector(selectSelectedInterests);
  const feed = contentApi.useGetFeedInfiniteQuery(q ? skipToken : feedArgs(filter, category, enabled, interests));
  const search = contentApi.useSearchInfiniteQuery(q ? { q, type: filter } : skipToken);
  const { currentData, isFetching, error, refetch, fetchNextPage, hasNextPage } =
    q ? search : feed;
  const pages = currentData?.pages;
  const last = pages?.at(-1);
  const { visible, added } = useMemo(() => collect(pages), [pages]);
  const failure = unavailable.safeParse(error);
  const sources = failure.success ? sourceStatus(failure.data.data.providers)
    : last && !error ? sourceStatus(last.providers) : undefined;
  const message = sources?.message || (q ? "Search is temporarily unavailable." : "The feed is temporarily unavailable.");
  const recover = !error && last?.status === "partial" && sources?.retryable;
  const more = useRef<HTMLButtonElement>(null);
  const automatic = hasNextPage && added && last?.status === "success" && !isFetching && !error;

  useEffect(() => {
    const button = more.current;
    if (!automatic || !button || typeof IntersectionObserver === "undefined") return;
    // Require fresh scrolling for each page, even if the button stays visible.
    let active = true;
    let armed = false;
    const observer = new IntersectionObserver((entries) => {
      if (active && armed && entries.some(entry => entry.isIntersecting)) {
        active = false;
        observer.disconnect();
        void fetchNextPage();
      }
    });
    const observe = () => {
      if (!active) return;
      armed = true;
      observer.observe(button);
    };
    window.addEventListener("scroll", observe, { once: true, passive: true });
    return () => {
      active = false;
      window.removeEventListener("scroll", observe);
      observer.disconnect();
    };
  }, [automatic, q, filter, last, fetchNextPage]);

  return (
    <section aria-label={q ? "Search results" : "Personalized feed"}>
      <PageIntro
        title={q ? "Search results" : "Your daily pulse."}
        description={q ? `Results for “${q}”` : "Explore a mix of news, movies, and simulated social posts in one feed."}
      />
      <div className="feed-toolbar">
        <div className="filter-group" role="group" aria-label="Filter by content type">
          {filters.map(({ value, label, Icon }) => (
            <button key={value} type="button" aria-pressed={filter === value} onClick={() => setFilter(value)}>
              <Icon size={15} aria-hidden="true" />
              {q && value === "all" ? "All" : label}
            </button>
          ))}
        </div>
        <p role="status" className="feed-count">
          {isFetching ? (last ? "Loading more…" : q ? "Searching…" : "Loading feed…")
            : last && q ? `${visible.length} ${visible.length === 1 ? "result" : "results"} loaded`
            : last ? `${visible.length} ${visible.length === 1 ? "item" : "items"}` : null}
        </p>
      </div>
      {!q && filter === "all" && (
        <p className="mb-4 text-sm text-muted">
          Personalized for you · <Link className="underline" href="/settings">Settings</Link>
        </p>
      )}
      {!last ? (
        error ? <ContentError description={message} onRetry={sources?.disabledOnly ? undefined : refetch} />
          : <div className="content-grid">{Array.from({ length: 6 }, (_, i) => <ContentSkeleton key={i} />)}</div>
      ) : (
        <>
          {(error || last.status === "partial") && (
            <p role="alert" className="feed-notice">
              {error && "Couldn’t load more. "}{message}
              {recover && (hasNextPage
                ? " Load more to continue and retry temporarily unavailable sources."
                : " No continuation is available for this feed.")}
            </p>
          )}
          {visible.length ? (
            <section aria-labelledby="feed-items">
              <h2 id="feed-items" className="sr-only">Feed items</h2>
              <ul className="content-grid">
                {visible.map((item, index) => {
                  const featured = index === 0 && item.type === "news";
                  return (
                    <li key={item.id} className={featured ? "featured-entry" : undefined}>
                      <ContentCard item={item} featured={featured} />
                    </li>
                  );
                })}
              </ul>
            </section>
          ) : q ? (
            last.status === "success" && !error && !hasNextPage
              ? <EmptyState title="No results found" description="Try another search or content type." />
              : null
          ) : (
            <EmptyState title="No items in this filter" description="Choose another content type or check back later." />
          )}
          {hasNextPage && !(error && sources?.disabledOnly) && (
            <div className="mt-5 text-center">
              <button ref={more} className="action-link" type="button" disabled={isFetching}
                onClick={() => void fetchNextPage()}>
                {isFetching ? "Loading more…" : error ? "Retry loading more"
                  : recover ? "Load more and retry sources" : "Load more"}
              </button>
            </div>
          )}
        </>
      )}
    </section>
  );
}
