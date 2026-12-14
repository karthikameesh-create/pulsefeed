import "server-only";
import { getHeadlines } from "../providers/news";
import { createProviderCache } from "./cache";
import { newsPageSize, type FeedRequest } from "./request";

export const cached = createProviderCache();

export function newsEnabled() {
  return process.env.NODE_ENV === "development" && process.env.FEED_NEWS_SOURCE === "newsapi";
}

export function headlines(category: FeedRequest["category"], page: number) {
  return cached(
    `newsapi:v2:top-headlines:en:${category}:${page}:${newsPageSize}`,
    () => getHeadlines({ category, page, pageSize: newsPageSize }),
  );
}
