import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET } from "@/app/api/search/route";
import { GET as feed } from "@/app/api/feed/route";
import { getSocialPosts } from "@/server/providers/social";
import { createProviderCache } from "@/server/feed/cache";

const remote = vi.fn<typeof fetch>();
const articles = { status: "ok", totalResults: 1, articles: [{ title: "Report", url: "https://example.org/story" }] };
const movies = { page: 1, total_pages: 1, total_results: 1, results: [{ id: 7, title: "Film" }] };

beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("FEED_NEWS_SOURCE", "newsapi");
  vi.stubEnv("NEWS_API_KEY", "news-secret");
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "movie-secret");
  remote.mockReset().mockImplementation(async url =>
    Response.json(String(url).includes("newsapi.org") ? articles : movies));
  vi.stubGlobal("fetch", remote);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  vi.useRealTimers();
});

async function request(params: string | Record<string, string>, status = 200, handler = GET) {
  const response = await handler(new Request("https://example.org/?" + new URLSearchParams(params)));
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body = await response.json();
  expect(JSON.stringify(body)).not.toMatch(/secret|private detail/);
  return body;
}

it("rejects invalid queries, controls, filters, duplicates and malformed cursors before retrieval", async () => {
  for (const params of ["", "q=", "q=++", "q=a", "q=ab%0Acd", "q=ab%00", "q=" + "a".repeat(101),
    "q=ab&type=movies", "q=ab&q=ab", "q=ab&type=all&type=news", "q=ab&category=general",
    "q=ab&cursor=abc", "q=ab&cursor=!", "q=ab&cursor=a&cursor=b"]) {
    expect(await request(params, 400)).toEqual({ status: "error", error: "invalid_request" });
  }
  expect(remote).not.toHaveBeenCalled();
});

it("normalizes and safely encodes punctuation and Unicode with source-specific authentication", async () => {
  const q = "  São   東京 &+?#=   ";
  await request({ q });
  expect(remote).toHaveBeenCalledTimes(2);
  const [[news, first], [movie, second]] = remote.mock.calls;
  const a = new URL(String(news));
  const b = new URL(String(movie));
  expect(a.origin + a.pathname).toBe("https://newsapi.org/v2/everything");
  expect(Object.fromEntries(a.searchParams)).toEqual({
    q: "São 東京 &+?#=", language: "en", page: "1", pageSize: "10", sortBy: "relevancy",
  });
  expect(first?.headers).toEqual({ "X-Api-Key": "news-secret" });
  expect(b.origin + b.pathname).toBe("https://api.themoviedb.org/3/search/movie");
  expect(Object.fromEntries(b.searchParams)).toEqual({
    query: "São 東京 &+?#=", language: "en-US", page: "1", include_adult: "false",
  });
  expect(second?.headers).toEqual({ Authorization: "Bearer movie-secret" });
});

it("binds bounded cursors to normalized query, source and search mode in both directions", async () => {
  remote.mockResolvedValueOnce(Response.json({ ...movies, total_pages: 2 }));
  const q = "🎬".repeat(100);
  const type = "movie";
  const { nextCursor: cursor } = await request({ q, type });
  expect(cursor.length).toBeLessThanOrEqual(256);
  await request({ q: "another", type, cursor }, 400);
  await request({ q, type: "all", cursor }, 400);
  await request({ type, cursor }, 400, feed);
  const { nextCursor } = await request({ type: "social" }, 200, feed);
  await request({ type: "social", q: "science", cursor: nextCursor }, 400);
  remote.mockResolvedValueOnce(Response.json({ ...movies, page: 2, total_pages: 2 }));
  expect(await request({ q: " " + q, type, cursor })).toMatchObject({ hasMore: false, nextCursor: null });
  expect(remote).toHaveBeenCalledTimes(2);
});

it("interleaves sources and advances successful pages while retrying a failed provider", async () => {
  remote.mockResolvedValueOnce(Response.json({ message: "private detail" }, { status: 429 }))
    .mockResolvedValueOnce(Response.json({ ...movies, total_pages: 2 }));
  const first = await request({ q: "technology" });
  expect(first.status).toBe("partial");
  expect(first.items[0].type).toBe("movie");
  expect(first.providers.newsapi.error).toBe("rate_limit");
  remote.mockResolvedValueOnce(Response.json(articles))
    .mockResolvedValueOnce(Response.json({ ...movies, total_pages: 2, page: 2 }));
  const second = await request({ q: "technology", cursor: first.nextCursor });
  expect(second.status).toBe("success");
  expect(second.items.slice(0, 3).map((item: { type: string }) => item.type)).toEqual(["news", "movie", "social"]);
  expect(remote.mock.calls.map(([url]) => new URL(String(url)).searchParams.get("page"))).toEqual(["1","1","1","2"]);
});

it("keeps disabled news offline even with credentials and offers no disabled-only continuation", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const result = await request({ q: "unmatchedxyz", type: "news" }, 503);
  expect(result.providers.newsapi.error).toBe("disabled");
  expect(remote).not.toHaveBeenCalled();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("FEED_NEWS_SOURCE", "disabled");
  expect(await request({ q: "unmatchedxyz" })).toMatchObject({ status: "partial", hasMore: false });
  expect(remote).toHaveBeenCalledTimes(1);
});

it("separates genuine empty responses from malformed remote data and complete failure", async () => {
  remote.mockResolvedValueOnce(Response.json({ status: "ok", articles: [], totalResults: 0 }))
    .mockResolvedValueOnce(Response.json({ ...movies, total_pages: 0, total_results: 0, results: [] }));
  expect(await request({ q: "xyzzy" })).toMatchObject({ items: [], status: "success", nextCursor: null });
  for (const type of ["movie", "news"]) {
    remote.mockResolvedValueOnce(Response.json({ message: "private detail" }));
    expect(await request({ q: "broken", type }, 503)).toMatchObject({ status: "error", error: "unavailable" });
  }
});

it("searches all social records, ranks titles ahead of descriptions and combines metadata terms", async () => {
  const search = async (q: string) => (await request({ q, type: "social" })).items;
  expect((await search("worn FABRICS"))[0].id).toBe("social:swatches");
  expect((await search("focus"))[0].id).toBe("social:tabs");
  expect((await search("@demo_focus Lena engineer keyboard"))[0].id).toBe("social:tabs");
  expect(await search("unrelatedzz")).toEqual([]);
  expect(remote).not.toHaveBeenCalled();
});

it("paginates only matching posts in stable groups of six", async () => {
  const first = await getSocialPosts({ q: "technology" });
  const last = await getSocialPosts({ q: "TECHNOLOGY", page: 2 });
  if (!first.ok || !last.ok) throw Error("social lookup failed");
  expect(first.items).toHaveLength(6);
  expect(first.pagination.nextPage).toBe(2);
  expect(last.pagination.nextPage).toBeNull();
  expect(new Set([...first.items, ...last.items].map(item => item.id)).size).toBe(12);
});

it("coalesces equivalent searches, isolates feed and other queries and expires after one minute", async () => {
  vi.useFakeTimers({ toFake: ["Date"] });
  const type = "movie";
  await Promise.all(["cache test", " cache   test "].map(q => request({ q, type })));
  await request({ type }, 200, feed);
  await request({ q: "cache other", type });
  vi.advanceTimersByTime(59_999);
  await request({ q: "cache test", type });
  expect(remote).toHaveBeenCalledTimes(3);
  vi.advanceTimersByTime(1);
  await request({ q: "cache test", type });
  expect(remote).toHaveBeenCalledTimes(4);
});

it("bounds distinct pending loads without dropping requests for the same key", async () => {
  const cache = createProviderCache(1, 60_000);
  const load = vi.fn(async () => ({ provider: "tmdb", ok: false, error: "network" } as const));
  const tasks = [cache("a", load), cache("a", load)];
  await expect(cache("b", load)).rejects.toThrow();
  await Promise.all(tasks);
  expect(load).toHaveBeenCalledTimes(1);
  await cache("b", load);
  expect(load).toHaveBeenCalledTimes(2);
});

it("continues past an adult-only movie page with disabled news and stops after eligible results", async () => {
  vi.stubEnv("FEED_NEWS_SOURCE", undefined);
  const q = "unmatchedfilmxyz";
  remote.mockResolvedValueOnce(Response.json({ ...movies, total_pages: 2, total_results: 2,
    results: [{ ...movies.results[0], adult: true }] }))
    .mockResolvedValueOnce(Response.json({ ...movies, page: 2, total_pages: 2, total_results: 2 }));
  const first = await request({ q });
  expect(first).toMatchObject({ status: "partial", items: [], hasMore: true });
  expect(await request({ q, cursor: first.nextCursor })).toMatchObject({
    status: "partial", items: [{ id: "tmdb:7" }], hasMore: false, nextCursor: null,
  });
  expect(remote).toHaveBeenCalledTimes(2);
});
