import "server-only";
import type { ContentItem } from "@/types/content";
import type { FeedProvider, FeedResponse, ProviderStatus } from "@/types/feed";
import type { ProviderResult } from "../providers/contract";
import { getHeadlines } from "../providers/news";
import { getPopularMovies } from "../providers/tmdb";
import { getSocialPosts } from "../providers/social";
import { createProviderCache } from "./cache";
import { encodeCursor, includesSource, newsPageSize, type FeedRequest, type SearchRequest } from "./request";
import { topicIds } from "@/features/feed/preferences";
import { genresFor } from "../providers/options";
import { ranked } from "./relevance";

const searchCache = createProviderCache(128, 60_000);
const cached = createProviderCache();

function interleave(groups: ContentItem[][]) {
  const items = new Map<string, ContentItem>();
  const length = Math.max(...groups.map(group => group.length));
  for (let index = 0; index < length; index++) {
    for (const group of groups) {
      const item = group[index];
      if (item && !items.has(item.id)) items.set(item.id, item);
    }
  }
  return [...items.values()];
}

export async function aggregateFeed(request: FeedRequest | SearchRequest): Promise<FeedResponse> {
  const selected = request.v === 1 ? request.interests?.split(",") : undefined;
  const interests = topicIds.filter(id => selected?.includes(id));
  const genres = genresFor(interests);
  const enabled = process.env.NODE_ENV === "development" && process.env.FEED_NEWS_SOURCE === "newsapi";
  const next = { ...request };
  const providers: Record<FeedProvider, ProviderStatus> = {
    newsapi: { status: "excluded" },
    tmdb: { status: "excluded" },
    social: { status: "excluded" },
  };

  async function run(
    key: FeedProvider,
    filter: ContentItem["type"],
    load: (page: number) => Promise<ProviderResult<FeedProvider>>,
  ): Promise<ContentItem[]> {
    if (!includesSource(request, filter)) return [];
    const page = request[key];
    if (page === null) {
      providers[key] = { status: "exhausted" };
      return [];
    }
    if (key === "newsapi" && !enabled) {
      providers[key] = { status: "failed", error: "disabled" };
      return [];
    }
    try {
      const result = await load(page);
      if (!result.ok) {
        providers[key] = { status: "failed", error: result.error };
        return [];
      }
      next[key] = result.pagination.nextPage;
      providers[key] = { status: "success" };
      return interests.length && key !== "social" ? ranked<ContentItem>(result.items, interests) : result.items;
    } catch {
      providers[key] = { status: "failed", error: "unexpected" };
      return [];
    }
  }

  const groups = request.v === 2 ? await Promise.all([
    run("newsapi", "news", page => searchCache(
      `newsapi:v2:everything:en:relevancy:${newsPageSize}:${page}:${request.q}`,
      () => getHeadlines({ q: request.q, page, pageSize: newsPageSize }),
    )),
    run("tmdb", "movie", page => searchCache(
      `tmdb:v3:search:en-US:adult=false:${page}:${request.q}`,
      () => getPopularMovies({ q: request.q, page }),
    )),
    run("social", "social", page => getSocialPosts({ q: request.q, page })),
  ]) : await Promise.all([
    run("newsapi", "news", page => cached(
      `newsapi:v2:top-headlines:en:${request.category}:${page}:${newsPageSize}`,
      () => getHeadlines({ category: request.category, page, pageSize: newsPageSize }),
    )),
    run("tmdb", "movie", page => cached(
      `tmdb:v3:${genres.length ? "discover:" + genres.join("|") : "popular"}:en-US:${page}`,
      () => getPopularMovies(genres.length ? { page, genres } : { page }),
    )),
    run("social", "social", page => getSocialPosts(interests.length ? { page, interests } : { page })),
  ]);
  const statuses = Object.values(providers).map(value => value.status);
  const failed = statuses.includes("failed");
  const newsMode = enabled ? "newsapi" : "disabled";
  if (failed && !statuses.includes("success")) {
    return { status: "error", error: "unavailable", newsMode, providers, hasMore: false, nextCursor: null };
  }
  // A disabled provider alone cannot make progress.
  const continuation = next.tmdb || next.social || (next.newsapi && (enabled || request.v === 1));
  return {
    status: failed ? "partial" : "success", newsMode, providers, items: interleave(groups),
    ...(continuation
      ? { hasMore: true, nextCursor: encodeCursor(next) }
      : { hasMore: false, nextCursor: null }),
  };
}
