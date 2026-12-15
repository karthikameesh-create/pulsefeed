import "server-only";
import { getNewsMode } from "../providers/news-policy";
import { getHeadlines } from "../providers/news";
import { createProviderCache } from "./cache";
import { newsPageSize, type FeedRequest } from "./request";

export const cached = createProviderCache();

export function headlines(category: FeedRequest["category"], page: number) {
  return cached(
    `${getNewsMode()}:v2:top-headlines:en:${category}:${page}:${newsPageSize}`,
    () => getHeadlines({ category, page, pageSize: newsPageSize }),
  );
}
