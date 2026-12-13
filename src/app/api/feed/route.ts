import type { FeedResponse } from "@/types/feed";
import { aggregateFeed } from "@/server/feed/aggregate";
import { parseRequest } from "@/server/feed/request";

function json(body: FeedResponse, status: number) {
  return Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
}

export async function GET(request: Request) {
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
