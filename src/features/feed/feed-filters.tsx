"use client";

import { skipToken } from "@reduxjs/toolkit/query";
import { PageIntro } from "@/components/dashboard/page-intro";
import { ContentFilters, type Filter } from "@/components/content/content-filters";
import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { ContentError, ContentSkeleton, EmptyState } from "@/components/content/content-states";
import type { ContentItem } from "@/types/content";
import { ContentCard } from "@/components/content/content-card";
import { contentApi, type FeedPage } from "@/services/content-api";
import Link from "next/link";
import { usePersistenceReady } from "../persistence/persistence-controller";
import { useAppSelector } from "@/store/hooks";
import { selectEnabledContentTypes, selectPreferredNewsCategory, selectSelectedInterests } from "../preferences/preferences-slice";
import { FeedGrid } from "../ordering/feed-grid";
import { orderKey } from "../ordering/ordering-slice";
import { feedArgs } from "./preferences";
import { z } from "zod";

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
  const ready = usePersistenceReady();
  const q = useAppSelector(state => state.search);
  const feedFilter = useState<Filter>("all");
  const searchFilter = useState<Filter>("all");
  const [filter, setFilter] = q ? searchFilter : feedFilter;
  const category = useAppSelector(selectPreferredNewsCategory);
  const enabled = useAppSelector(selectEnabledContentTypes);
  const interests = useAppSelector(selectSelectedInterests);
  const args = q || !ready ? skipToken : feedArgs(filter, category, enabled, interests);
  const feed = contentApi.useGetFeedInfiniteQuery(args);
  const context = args === skipToken ? null : orderKey(args);
  const [editing, setEditing] = useState<string | null>(null);
  if (editing && editing !== context) setEditing(null);
  const search = contentApi.useSearchInfiniteQuery(q ? { q, type: filter } : skipToken);
  const { currentData, isFetching, error, refetch, fetchNextPage, hasNextPage } =
    q ? search : feed;
  const pages = currentData?.pages;
  const last = pages?.at(-1);
  const { visible, added } = useMemo(() => collect(pages), [pages]);
  const featured = visible[0]?.type === "news" ? visible[0] : undefined;
  const failure = unavailable.safeParse(error);
  const sources = failure.success ? sourceStatus(failure.data.data.providers)
    : last && !error ? sourceStatus(last.providers) : undefined;
  const message = sources?.message || (q ? "Search is temporarily unavailable." : "The feed is temporarily unavailable.");
  const recover = !error && last?.status === "partial" && sources?.retryable;
  const more = useRef<HTMLButtonElement>(null);
  const count = useRef<HTMLParagraphElement>(null);
  const paginationKey = context ?? JSON.stringify([q, filter]);
  const manual = useRef<string | null>(null);
  const showMore = hasNextPage && !(error && sources?.disabledOnly);
  const [focused, setFocused] = useState(false);
  // Removing a button does not reliably fire blur.
  if (focused && !showMore) setFocused(false);

  useLayoutEffect(() => {
    if (manual.current !== paginationKey) manual.current = null;
    if (isFetching || !manual.current) return;
    manual.current = null;
    // A continuing page or retry keeps the same focused button.
    if (!more.current && document.activeElement === document.body) count.current?.focus();
  }, [paginationKey, isFetching, last, error]);

  const automatic = !editing && hasNextPage && added && (last?.status === "success" || sources?.disabledOnly) && !isFetching && !error;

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
        <ContentFilters filter={filter} setFilter={setFilter} shortLabel={Boolean(q)} />
        <p ref={count} tabIndex={-1} role="status" className="feed-count">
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
              {context ? (
                <>
                  {featured && <ContentCard item={featured} featured editing={editing === context} />}
                  <FeedGrid key={context} context={context} items={featured ? visible.slice(1) : visible}
                    editing={editing === context} toggle={() => setEditing(editing ? null : context)} />
                </>
              ) : (
                <ul className="content-grid">
                  {visible.map(item => (
                    <li key={item.id} className={item === featured ? "featured-entry" : undefined}>
                      <ContentCard item={item} featured={item === featured} />
                    </li>
                  ))}
                </ul>
              )}
            </section>
          ) : last.status === "success" && !error && !hasNextPage ? (
            <EmptyState
              title={q ? "No results found" : "No items in this filter"}
              description={q ? "Try another search or content type." : "Choose another content type or check back later."}
            />
          ) : null}
          {showMore && (
            <div className="mt-5 text-center">
              <button ref={more} className="action-link" type="button" disabled={isFetching && !focused}
                aria-disabled={isFetching}
                onFocus={() => setFocused(true)}
                onBlur={() => {
                  setFocused(false);
                  manual.current = null;
                }}
                onClick={event => {
                  if (isFetching) return;
                  manual.current = event.currentTarget === document.activeElement ? paginationKey : null;
                  void fetchNextPage();
                }}>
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
