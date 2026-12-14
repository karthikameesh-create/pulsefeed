import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { posts } from "@/server/providers/social-posts";
import { engagementScore } from "@/server/feed/trending";
import type { TrendingResponse } from "@/types/trending";

const upstream = vi.fn<(url: URL, init: RequestInit) => Promise<Response>>();
const request = () => new Request("http://localhost/api/trending");
let GET: typeof import("@/app/api/trending/route").GET;

beforeEach(async () => {
  vi.resetModules();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("FEED_NEWS_SOURCE", "newsapi");
  vi.stubEnv("NEWS_API_KEY", "secret");
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "token");
  vi.stubGlobal("fetch", upstream.mockReset());
  ({ GET } = await import("@/app/api/trending/route"));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.doUnmock("@/server/providers/social-posts");
  vi.doUnmock("@/server/feed/trending");
});

function movies(results: unknown[]) {
  return Response.json({ page: 1, total_pages: 2, total_results: 20, results });
}

it("shares concurrent general headlines with Feed and isolates weekly movies from popular", async () => {
  const feed = await import("@/app/api/feed/route");
  upstream.mockImplementation(async url => {
    if (url.hostname === "newsapi.org") {
      const articles = [null, "bad", 2, 7, 5, 3, 7, 4, 1].map((day, i) => ({
        title: String(i), url: "https://publisher.example/" + i,
        publishedAt: typeof day === "number" ? `2025-01-0${day}T00:00:00Z` : day,
      }));
      return Response.json({ status: "ok", articles, totalResults: articles.length });
    }
    if (url.pathname.endsWith("popular")) return movies([]);
    return movies([{}, { id: 2, title: "Excluded", adult: true },
      ...[9, 1, 9, 3, 5, 4, 6, 8].map(id => ({ id, title: String(id), vote_average: 10 - id,
        vote_count: 1, poster_path: "/poster.jpg", release_date: "2024-04-01" }))]);
  });
  const [response, , broad] = await Promise.all([
    GET(request()), GET(request()), feed.GET(new Request("http://localhost/api/feed?category=general")),
  ]);
  expect(response.status).toBe(200);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const { status, sections } = await response.json();
  expect(status).toBe("success");
  expect(sections.newsapi.items.map((i: { title: string }) => i.title)).toEqual(["3", "6", "4", "7", "5", "2"]);
  expect((await broad.json()).items[0].title).toBe("0");
  expect(sections.tmdb.items.map((i: { id: string }) => i.id)).toEqual([9, 1, 3, 5, 4, 6].map(id => "tmdb:" + id));
  expect(sections.tmdb.items[0]).toMatchObject({ rating: 1, releaseYear: 2024, imageUrl: "https://image.tmdb.org/t/p/w500/poster.jpg" });
  expect(sections.social.items.map((item: { id: string }) => item.id)).toEqual([
    "social:offer", "social:portfolio", "social:citations", "social:diff", "social:changes", "social:notes",
  ]);
  expect(sections.social.items).toEqual([...posts].sort((a, b) => engagementScore(b) - engagementScore(a)).slice(0, 6));
  await GET(request());
  expect(upstream).toHaveBeenCalledTimes(3);
  expect(upstream).toHaveBeenCalledWith(new URL("https://api.themoviedb.org/3/trending/movie/week?language=en-US&page=1"),
    expect.objectContaining({ headers: { Authorization: "Bearer token" } }));
});

it("weights engagement and treats missing counts as zero", () => {
  expect(engagementScore({ ...posts[0], engagement: undefined })).toBe(0);
  expect(engagementScore({ ...posts[0], engagement: { likes: 1, comments: 3, shares: 5 } })).toBe(22);
});

it("keeps production news disabled and retries malformed weekly data without leaking upstream details", async () => {
  vi.stubEnv("NODE_ENV", "production");
  upstream.mockResolvedValueOnce(Response.json({ detail: "secret" })).mockResolvedValueOnce(movies([{ id: 1, title: "Adult", adult: true }]));
  const response = await GET(request());
  expect(response.status).toBe(200);
  const result: TrendingResponse = await response.json();
  expect(result).toMatchObject({ status: "partial", sections: {
    newsapi: { error: "disabled" }, tmdb: { error: "invalid_response" }, social: { status: "success" },
  } });
  expect(JSON.stringify(result)).not.toContain("secret");
  expect((await (await GET(request())).json()).sections.tmdb).toEqual({ status: "success", items: [] });
  expect(upstream).toHaveBeenCalledTimes(2);
});

it("rejects all query parameters before requesting providers", async () => {
  expect((await GET(new Request(request().url + "?cursor="))).status).toBe(400);
  expect(upstream).not.toHaveBeenCalled();
});

it("returns 503 when every source fails", async () => {
  vi.doMock("@/server/providers/social-posts", () => ({ posts: { length: 60, [Symbol.iterator]() { throw Error("secret"); } } }));
  vi.resetModules();
  upstream.mockRejectedValue(Error("secret"));
  const route = await import("@/app/api/trending/route");
  const response = await route.GET(request());
  expect(response.status).toBe(503);
  expect(await response.json()).toMatchObject({ status: "error", error: "unavailable", sections: {
    social: { error: "unexpected" }, newsapi: { error: "network" }, tmdb: { error: "network" },
  } });
});

it("sanitizes internal errors", async () => {
  vi.doMock("@/server/feed/trending", () => ({ aggregateTrending() { throw Error("secret"); } }));
  vi.resetModules();
  const route = await import("@/app/api/trending/route");
  const response = await route.GET(request());
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ status: "error", error: "internal" });
});

it("treats three genuinely empty sources as success", async () => {
  vi.doMock("@/server/providers/social-posts", () => ({ posts: [] }));
  vi.resetModules();
  upstream.mockImplementation(async url => url.hostname === "newsapi.org"
    ? Response.json({ status: "ok", articles: [], totalResults: 0 }) : movies([]));
  const route = await import("@/app/api/trending/route");
  const response = await route.GET(request());
  expect(response.status).toBe(200);
  const empty = { status: "success", items: [] };
  expect(await response.json()).toEqual({ status: "success", sections: { newsapi: empty, tmdb: empty, social: empty } });
});

it("places undated articles last in source order and preserves dataset ties", async () => {
  const tied = posts.slice(0, 3).map(item => ({ ...item, engagement: undefined }));
  vi.doMock("@/server/providers/social-posts", () => ({ posts: [tied[0], ...tied] }));
  vi.resetModules();
  const articles = [undefined, "bad", "2025-01-01T00:00:00Z"].map((publishedAt, i) => ({
    title: String(i), url: "https://publisher.example/" + i, publishedAt,
  }));
  upstream.mockImplementation(async url => url.hostname === "newsapi.org"
    ? Response.json({ status: "ok", articles, totalResults: 3 }) : movies([]));
  const route = await import("@/app/api/trending/route");
  const { sections } = await (await route.GET(request())).json();
  expect(sections.newsapi.items.map((i: { title: string }) => i.title)).toEqual(["2", "0", "1"]);
  expect(sections.social.items).toEqual(tied);
});
