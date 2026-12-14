import "server-only";

export function newsEnabled() {
  return process.env.NODE_ENV === "development" && process.env.FEED_NEWS_SOURCE === "newsapi";
}
