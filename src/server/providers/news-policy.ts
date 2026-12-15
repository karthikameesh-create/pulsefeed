import "server-only";

export function getNewsMode() {
  const source = process.env.FEED_NEWS_SOURCE;
  if (source === "demo") return "demo";
  if (source === "newsapi" && process.env.NODE_ENV === "development") return "newsapi";
  return "disabled";
}
