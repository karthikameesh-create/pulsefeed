import type { TrendingResponse } from "@/types/trending";
import type { FeedResponse } from "@/types/feed";
import { aggregateFeed } from "@/server/feed/aggregate";
import type { FeedRequest, SearchRequest } from "./request";

export function json(body: FeedResponse | TrendingResponse, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function handleContent(request: Request, parseRequest: (params: URLSearchParams) => FeedRequest | SearchRequest | null) {
  // Access request data before the error boundary so Next can defer prerendering.
  const url = request.url;
  try {
    const input = parseRequest(new URL(url).searchParams);
    if (!input) return json({ status: "error", error: "invalid_request" }, 400);
    const feed = await aggregateFeed(input);
    return json(feed, feed.status === "error" ? 503 : 200);
  } catch {
    return json({ status: "error", error: "internal" }, 500);
  }
}
