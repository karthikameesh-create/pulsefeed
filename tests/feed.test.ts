import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { getHeadlines } from "@/server/providers/news";
import { getPopularMovies } from "@/server/providers/tmdb";
import { getSocialPosts } from "@/server/providers/social";
import type { ProviderResult } from "@/server/providers/contract";
import type { FeedResponse } from "@/types/feed";

vi.mock("@/server/providers/news");
vi.mock("@/server/providers/tmdb");
vi.mock("@/server/providers/social");

const news = vi.mocked(getHeadlines);
const movies = vi.mocked(getPopularMovies);
const social = vi.mocked(getSocialPosts);
const fields = { title: "Title", source: "Source", description: "", tags: [] };
const pagination = { page: 1, pageSize: 10, totalResults: 12, nextPage: 2 };
const headlines: ProviderResult<"newsapi"> = {
  provider: "newsapi", ok: true, pagination,
  items: ["n1", "n2"].map(id => ({ ...fields, type: "news", id })),
};
const popular: ProviderResult<"tmdb"> = {
  provider: "tmdb", ok: true, pagination: { ...pagination, totalPages: 2 },
  items: ["m1", "m2"].map(id => ({ ...fields, type: "movie", id })),
};
const posts: ProviderResult<"social"> = {
  provider: "social", ok: true, pagination: { ...pagination, pageSize: 6, nextPage: null },
  items: [{ ...fields, type: "social", id: "s1", authorHandle: "@test" }],
};
const failure = { provider: "newsapi", ok: false, error: "rate_limit" } as const;

let GET: typeof import("@/app/api/feed/route").GET;
beforeEach(async () => {
  vi.resetModules();
  vi.resetAllMocks();
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("FEED_NEWS_SOURCE", "newsapi");
  vi.stubEnv("NEWS_API_KEY", "fake-secret");
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "fake-token");
  vi.stubGlobal("fetch", vi.fn());
  news.mockResolvedValue(headlines);
  movies.mockResolvedValue(popular);
  social.mockResolvedValue(posts);
  ({ GET } = await import("@/app/api/feed/route"));
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

async function request(query = "", status = 200) {
  const response = await GET(new Request("http://localhost/api/feed?" + query));
  expect(response.status).toBe(status);
  expect(response.headers.get("cache-control")).toBe("private, no-store");
  const body: FeedResponse = await response.json();
  expect(JSON.stringify(body)).not.toMatch(/fake-secret|fake-token|private detail/);
  return body;
}

const state = { v: 1, type: "all", category: "technology", newsapi: 1, tmdb: 1, social: 1 };
function cursor(changes: Record<string, unknown>) {
  return "cursor=" + Buffer.from(JSON.stringify({ ...state, ...changes })).toString("base64url");
}

it.each([
  "__proto__=x", "type=movies", "category=politics", "pageSize=100", "type=news&type=news", "cursor=",
  "cursor=%25", "cursor=bm90LWpzb24", "cursor=" + "a".repeat(257), cursor({ v: 2 }),
  cursor({ newsapi: 11 }), cursor({ tmdb: 501 }), cursor({ social: 1001 }),
  cursor({ social: 0 }), cursor({ newsapi: 1.5 }), cursor({ tmdb: "2" }), cursor({ extra: 1 }),
  cursor({}) + "&type=movie", cursor({}) + "&category=science", cursor({ type: "news" }) + "&type=news",
])("rejects %s before provider execution", async query => {
  expect(await request(query, 400)).toEqual({ status: "error", error: "invalid_request" });
  for (const mock of [news, movies, social]) expect(mock).not.toHaveBeenCalled();
});

it("starts all providers concurrently and interleaves in stable order with first ID winning", async () => {
  const pending = Promise.withResolvers<ProviderResult<"newsapi">>();
  news.mockReturnValueOnce(pending.promise);
  const response = request();
  await vi.waitFor(() => {
    expect(news).toHaveBeenCalledWith({ page: 1, pageSize: 10, category: "technology" });
    expect(movies).toHaveBeenCalledWith({ page: 1 });
    expect(social).toHaveBeenCalledWith({ page: 1 });
  });
  pending.resolve({ ...headlines, items: [...headlines.items, { ...headlines.items[0], title: "duplicate" }] });
  const body = await response;
  expect(body).toMatchObject({ status: "success", newsMode: "newsapi", hasMore: true });
  if (body.status === "error") throw Error();
  expect(body.items.map(item => item.id)).toEqual(["n1", "m1", "s1", "n2", "m2"]);
  expect(body.items[0].title).toBe("Title");
});

it.each(["news", "movie", "social"])("runs only %s", async type => {
  const body = await request("type=" + type);
  expect(body.status).toBe("success");
  expect(news).toHaveBeenCalledTimes(Number(type === "news"));
  expect(movies).toHaveBeenCalledTimes(Number(type === "movie"));
  expect(social).toHaveBeenCalledTimes(Number(type === "social"));
});

it("retries failed news on the next client request while movies advance and social stops", async () => {
  news.mockResolvedValueOnce(failure);
  const body = await request();
  expect(body).toMatchObject({ status: "partial", providers: { newsapi: { status: "failed", error: "rate_limit" } } });
  if (body.status !== "partial" || !body.nextCursor) throw Error();
  expect(body.items.map(item => item.id)).toEqual(["m1", "s1", "m2"]);
  expect(news).toHaveBeenCalledTimes(1);
  const next = await request("cursor=" + body.nextCursor);
  expect(news).toHaveBeenNthCalledWith(2, { page: 1, pageSize: 10, category: "technology" });
  expect(movies).toHaveBeenLastCalledWith({ page: 2 });
  expect(social).toHaveBeenCalledTimes(1);
  expect(next).toMatchObject({ status: "success", providers: { social: { status: "exhausted" } } });
});

it("keeps successful items on TMDB timeout", async () => {
  movies.mockResolvedValueOnce({ provider: "tmdb", ok: false, error: "timeout" });
  expect(await request()).toMatchObject({
    status: "partial", providers: { tmdb: { error: "timeout" } },
    items: [{ id: "n1" }, { id: "s1" }, { id: "n2" }],
  });
});

it("isolates and sanitizes provider exceptions", async () => {
  social.mockImplementationOnce(() => { throw Error("private detail fake-secret fake-token"); });
  expect(await request()).toMatchObject({ status: "partial", providers: { social: { error: "unexpected" } } });
});

it("ends continuation on total active failure even with exhausted providers", async () => {
  news.mockResolvedValueOnce(failure);
  movies.mockRejectedValueOnce(Error("private detail"));
  expect(await request(cursor({ social: null }), 503)).toMatchObject({
    status: "error", error: "unavailable", hasMore: false, nextCursor: null,
    providers: { social: { status: "exhausted" }, tmdb: { error: "unexpected" } },
  });
});

it("accepts the last allowed news page and distinguishes empty success from failure", async () => {
  news.mockResolvedValueOnce({ ...headlines, items: [], pagination: { ...pagination, page: 10, nextPage: null } });
  expect(await request(cursor({ newsapi: 10, tmdb: null, social: null }))).toMatchObject({
    status: "success", items: [], hasMore: false, nextCursor: null,
  });
  expect(news).toHaveBeenCalledWith({ page: 10, category: "technology", pageSize: 10 });
});

it("returns an empty terminal page without calls for an exhausted cursor", async () => {
  expect(await request(cursor({ newsapi: null, tmdb: null, social: null }))).toMatchObject({
    status: "success", items: [], hasMore: false, nextCursor: null,
  });
  for (const mock of [news, movies, social]) expect(mock).not.toHaveBeenCalled();
});

it("separates news categories and pages while sharing identical provider requests", async () => {
  await Promise.all([request(), request("type=news"), request("category=science"), request(cursor({ newsapi: 2 }))]);
  expect(news).toHaveBeenCalledTimes(3);
  expect(movies).toHaveBeenCalledTimes(1);
  expect(news).toHaveBeenCalledWith({ category: "science", page: 1, pageSize: 10 });
});

it.each(["development", "production"] as const)("disables news safely in %s", async env => {
  vi.stubEnv("NODE_ENV", env);
  if (env === "development") vi.stubEnv("FEED_NEWS_SOURCE", undefined);
  expect(await request("type=news", 503)).toMatchObject({
    newsMode: "disabled", error: "unavailable",
    providers: { newsapi: { error: "disabled" }, social: { status: "excluded" } },
  });
  expect(await request()).toMatchObject({ newsMode: "disabled", status: "partial" });
  expect(news).not.toHaveBeenCalled();
});

it("sanitizes unexpected internal errors", async () => {
  const request = new Request("http://localhost/api/feed");
  vi.spyOn(request, "url", "get").mockReturnValue("private detail");
  const response = await GET(request);
  expect(response.status).toBe(500);
  expect(await response.json()).toEqual({ status: "error", error: "internal" });
});

it("walks the real local social dataset to completion using only returned cursors", async () => {
  const local = await vi.importActual<typeof import("@/server/providers/social")>("@/server/providers/social");
  social.mockImplementation(local.getSocialPosts);
  let query = "type=social";
  const ids = new Set<string>();
  for (let page = 1; page <= 10; page++) {
    const body = await request(query);
    if (body.status !== "success") throw Error("Expected successful social page");
    expect(body.items).toHaveLength(6);
    body.items.forEach(item => ids.add(item.id));
    expect(body.hasMore).toBe(page < 10);
    if (page === 10) expect(body.nextCursor).toBeNull();
    query = "type=social&cursor=" + body.nextCursor;
  }
  expect(ids.size).toBe(60);
  expect(news).not.toHaveBeenCalled();
  expect(movies).not.toHaveBeenCalled();
});

it("interleaves six local posts with full news and movie pages", async () => {
  const local = await vi.importActual<typeof import("@/server/providers/social")>("@/server/providers/social");
  social.mockImplementation(local.getSocialPosts);
  news.mockResolvedValue({ ...headlines, items: Array.from({ length: 10 }, (_, i) => ({
    ...fields, type: "news" as const, id: "n" + i,
  })) });
  movies.mockResolvedValue({ ...popular, items: Array.from({ length: 20 }, (_, i) => ({
    ...fields, type: "movie" as const, id: "m" + i,
  })) });
  const body = await request();
  if (body.status !== "success") throw Error("Missing full feed");
  expect(body.items).toHaveLength(36);
  expect(body.items.slice(0, 18).map(item => item.type)).toEqual(Array(6).fill(["news", "movie", "social"]).flat());
});

it.each([
  "sources=", "sources=movie,movie", "sources=movies", "sources=news&sources=movie",
  "interests=ai", "interests=science,", "interests=career,career", "interests=movies&interests=career",
  "type=movie&sources=news", "type=social&interests=movies", "genres=99",
])("rejects invalid preference query %s", async query => {
  await request(query, 400);
  for (const mock of [news, movies, social]) expect(mock).not.toHaveBeenCalled();
});

it("binds canonical preferences to continuation and skips excluded news", async () => {
  const body = await request("sources=social,movie&interests=technology,science");
  expect(body).toMatchObject({ status: "success", providers: { newsapi: { status: "excluded" } } });
  if (body.status !== "success" || !body.nextCursor) throw Error();
  const cursor = "&cursor=" + body.nextCursor;
  await request("sources=movie,social&interests=science" + cursor, 400);
  await request("sources=movie&interests=science,technology" + cursor, 400);
  await request("sources=movie,social&interests=science,technology" + cursor);
  expect(news).not.toHaveBeenCalled();
  expect(movies.mock.calls).toEqual([[{ page: 1, genres: [99, 878] }], [{ page: 2, genres: [99, 878] }]]);
  expect(social).toHaveBeenCalledExactlyOnceWith({ page: 1, interests: ["technology", "science"] });
});

it("shares only equivalent movie retrieval modes and genres", async () => {
  for (const interests of ["", "business", "science", "career", "technology", "career,technology", "technology,science",
    "technology,programming,career,movies,science,business,lifestyle"]) {
    await request("sources=movie" + (interests && "&interests=" + interests));
  }
  expect(movies.mock.calls.map(([options]) => options)).toEqual([
    { page: 1 }, { page: 1, genres: [99] }, { page: 1, genres: [878] }, { page: 1, genres: [99, 878] },
  ]);
  expect(news).not.toHaveBeenCalled();
  expect(social).not.toHaveBeenCalled();
});

it("ranks each page independently of cached provider order and preserves source rotation", async () => {
  news.mockResolvedValue({ ...headlines, items: [headlines.items[0], { ...headlines.items[1], title: "New film" }] });
  const query = "sources=news,movie&category=sports";
  const ranked = await request(query + "&interests=movies");
  const broad = await request(query);
  if (ranked.status === "error" || broad.status === "error") throw Error();
  expect(ranked.items.map(item => item.id)).toEqual(["n2", "m1", "n1", "m2"]);
  expect(broad.items.map(item => item.id)).toEqual(["n1", "m1", "n2", "m2"]);
  expect(news).toHaveBeenCalledExactlyOnceWith({ category: "sports", pageSize: 10, page: 1 });
  expect(social).not.toHaveBeenCalled();
});

it("round-trips long preference selections within the original cursor bound", async () => {
  const query = "type=all&category=entertainment&sources=movie,social&interests=technology,programming,movies,science,business,lifestyle";
  const body = await request(query);
  if (body.status !== "success" || !body.nextCursor) throw Error();
  expect(body.nextCursor.length).toBeLessThanOrEqual(256);
  await request(query + "&cursor=" + body.nextCursor);
  expect(movies).toHaveBeenLastCalledWith({ page: 2, genres: [99, 878] });
});

it("ends News and Social after ten social pages when news is disabled", async () => {
  vi.stubEnv("FEED_NEWS_SOURCE", undefined);
  const local = await vi.importActual<typeof import("@/server/providers/social")>("@/server/providers/social");
  social.mockImplementation(local.getSocialPosts);
  const filters = "sources=news,social";
  let query = filters;
  const ids = new Set<string>();
  for (let page = 1; page <= 10; page++) {
    const body = await request(query);
    if (body.status !== "partial") throw Error("Expected disabled news disclosure");
    expect(body.providers.newsapi).toEqual({ status: "failed", error: "disabled" });
    body.items.forEach(item => ids.add(item.id));
    expect(body.hasMore).toBe(page < 10);
    if (page === 10) expect(body.nextCursor).toBeNull();
    query = filters + "&cursor=" + body.nextCursor;
  }
  expect(ids.size).toBe(60);
  expect(news).not.toHaveBeenCalled();
  expect(movies).not.toHaveBeenCalled();
});

it("continues only through eligible movie pages with disabled news", async () => {
  vi.stubEnv("NODE_ENV", "production");
  const first = await request("sources=news,movie");
  if (first.status !== "partial" || !first.hasMore) throw Error("Expected movie continuation");
  movies.mockResolvedValueOnce({ ...popular, pagination: { ...popular.pagination, page: 2, nextPage: null } });
  expect(await request("sources=news,movie&cursor=" + first.nextCursor)).toMatchObject({
    status: "partial", hasMore: false, nextCursor: null, providers: { newsapi: { error: "disabled" } },
  });
  expect(movies).toHaveBeenLastCalledWith({ page: 2 });
  expect(news).not.toHaveBeenCalled();
});
