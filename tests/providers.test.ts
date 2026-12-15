import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { getHeadlines } from "@/server/providers/news";
import { getPopularMovies, getWeeklyMovies } from "@/server/providers/tmdb";
import { relevance } from "@/server/feed/relevance";
import { getSocialPosts } from "@/server/providers/social";

const fetchMock = vi.fn<typeof fetch>();
const secret = "mock-private-token";
beforeEach(() => {
  vi.stubEnv("NODE_ENV", "development");
  vi.stubEnv("FEED_NEWS_SOURCE", "newsapi");
  vi.stubEnv("NEWS_API_KEY", secret);
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "  synthetic.payload.signature  ");
  vi.stubGlobal("fetch", fetchMock);
});
afterEach(() => {
  vi.restoreAllMocks();
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

function reply(data: unknown) {
  fetchMock.mockResolvedValueOnce(Response.json(data));
}

for (const [provider, env, load] of [
  ["newsapi", "NEWS_API_KEY", getHeadlines],
  ["tmdb", "TMDB_READ_ACCESS_TOKEN", getPopularMovies],
] as const) {
  describe(provider, () => {
    it("fails locally without a credential", async () => {
      vi.stubEnv(env, undefined);
      expect(await load()).toEqual({ provider, ok: false, error: "missing_configuration" });
      expect(fetchMock).not.toHaveBeenCalled();
      vi.stubEnv(env, "   ");
      expect(await load()).toEqual({ provider, ok: false, error: "missing_configuration" });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([0, -1, 1.5, Infinity])("rejects page %s", async (page) => {
      expect(await load({ page })).toEqual({ provider, ok: false, error: "invalid_input" });
      expect(fetchMock).not.toHaveBeenCalled();
    });

    it.each([[401, "authentication"], [403, "authentication"], [429, "rate_limit"], [503, "upstream"]] as const)(
      "preserves HTTP %i without forwarding sensitive text or retrying", async (status, error) => {
        fetchMock.mockResolvedValueOnce(new Response(secret, { status }));
        expect(await load()).toEqual({ provider, ok: false, error });
        expect(fetchMock).toHaveBeenCalledTimes(1);
      },
    );

    it("distinguishes network failure from timeout and drops exception details", async () => {
      fetchMock.mockRejectedValueOnce(new TypeError("https://example.org/?api_key=" + secret));
      expect(await load()).toEqual({ provider, ok: false, error: "network" });
      fetchMock.mockRejectedValueOnce(new DOMException(secret, "TimeoutError"));
      expect(await load()).toEqual({ provider, ok: false, error: "timeout" });
      expect(fetchMock.mock.calls[0][1]).toMatchObject({
        cache: "no-store", redirect: "error", signal: expect.any(AbortSignal),
      });
    });

    it("rejects invalid JSON and wrong envelopes", async () => {
      fetchMock.mockResolvedValueOnce(new Response("{" + secret));
      reply({ message: secret });
      for (let i = 0; i < 2; i++) {
        expect(await load()).toEqual({ provider, ok: false, error: "invalid_response" });
      }
    });
  });
}

describe("request deadlines", () => {
  it.each(["headers", "success body", "error body"])("cancels while waiting for %s", async (stage) => {
    const controller = new AbortController();
    const timeout = vi.spyOn(AbortSignal, "timeout").mockReturnValue(controller.signal);
    const started = Promise.withResolvers<void>();
    fetchMock.mockImplementationOnce(async (_, init) => {
      function waitForAbort<T>() {
        return new Promise<T>((_, reject) => {
          init?.signal?.addEventListener("abort", () => reject(new Error(secret)), { once: true });
          started.resolve();
        });
      }
      if (stage === "headers") return waitForAbort<Response>();
      const response = new Response(null, { status: stage === "success body" ? 200 : 401 });
      vi.spyOn(response, "text").mockImplementation(() => waitForAbort<string>());
      return response;
    });

    const pending = getHeadlines();
    await started.promise;
    expect(timeout).toHaveBeenCalledWith(8000);
    expect(fetchMock.mock.calls[0][1]?.signal).toBe(controller.signal);
    controller.abort();
    expect(await pending).toEqual({ provider: "newsapi", ok: false, error: "timeout" });
  });

  it.each([200, 503])("reports a body read failure without cancellation on HTTP %i", async (status) => {
    const response = new Response(null, { status });
    vi.spyOn(response, "text").mockRejectedValue(new TypeError(secret));
    fetchMock.mockResolvedValueOnce(response);
    expect(await getHeadlines()).toEqual({ provider: "newsapi", ok: false, error: "network" });
  });
});

const headline = { title: "New library", url: "https://example.org/story?item=2" };
it.each([
  ["development", undefined],
  ["production", "newsapi"],
] as const)("blocks both NewsAPI endpoints in %s without licensed access", async (mode, flag) => {
  vi.stubEnv("NODE_ENV", mode);
  vi.stubEnv("FEED_NEWS_SOURCE", flag);
  vi.stubEnv("NEWS_API_KEY", undefined);
  for (const params of [undefined, { q: "orbit" }]) {
    expect(await getHeadlines(params)).toEqual({ provider: "newsapi", ok: false, error: "disabled" });
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

describe("headlines", () => {
  it.each([
    [426, "maximumResultsReached", "invalid_input"],
    [401, "apiKeyExhausted", "rate_limit"],
    [400, "apiKeyDisabled", "authentication"],
    [503, "rateLimited", "rate_limit"],
    [403, "unrecognized", "authentication"],
  ] as const)("classifies HTTP %i with code %s privately", async (status, code, error) => {
    fetchMock.mockResolvedValueOnce(Response.json({ status: "error", code, message: secret }, { status }));
    expect(await getHeadlines()).toEqual({ provider: "newsapi", ok: false, error });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it.each([
    { status: "ok", code: "apiKeyInvalid" },
    { status: "error", code: ["maximumResultsReached"] },
  ])("falls back to HTTP 429 for malformed error envelope %j", async (body) => {
    fetchMock.mockResolvedValueOnce(Response.json(body, { status: 429 }));
    expect(await getHeadlines()).toEqual({ provider: "newsapi", ok: false, error: "rate_limit" });
  });

  it("allows offset 90 and stops before offset 120", async () => {
    for (const page of [3, 4]) {
      reply({ status: "ok", totalResults: 200, articles: [headline] });
      expect(await getHeadlines({ page, pageSize: 30 })).toMatchObject({
        ok: true, pagination: { page, pageSize: 30, totalResults: 200, nextPage: page === 3 ? 4 : null },
      });
    }
    expect(await getHeadlines({ page: 5, pageSize: 30 })).toMatchObject({ ok: false, error: "invalid_input" });
    expect(fetchMock).toHaveBeenCalledTimes(2);
  });

  it("stops on an empty article array despite a positive total", async () => {
    reply({ status: "ok", totalResults: 60, articles: [] });
    expect(await getHeadlines()).toEqual({
      provider: "newsapi", ok: true, items: [], pagination: { page: 1, pageSize: 10, totalResults: 60, nextPage: null },
    });
  });

  it("authenticates by header and retains attribution and next page on short pages", async () => {
    const article = {
      ...headline, description: "Opening today", author: "Editorial team", source: { name: "Journal" },
      urlToImage: "https://example.org/image.jpg", publishedAt: "2026-01-01T12:00:00Z",
    };
    reply({ status: "ok", totalResults: 38, articles: [article] });
    const result = await getHeadlines({ pageSize: 5 });
    const [url, init] = fetchMock.mock.calls[0];
    expect(String(url)).toBe("https://newsapi.org/v2/top-headlines?category=technology&language=en&page=1&pageSize=5");
    expect(new Headers(init?.headers).get("X-Api-Key")).toBe(secret);
    expect(result).toEqual({
      ok: true, provider: "newsapi", pagination: { page: 1, pageSize: 5, totalResults: 38, nextPage: 2 },
      items: [{
        type: "news", id: expect.stringMatching(/^newsapi:/), title: article.title, externalUrl: article.url,
        description: article.description, source: "Journal", author: article.author, tags: ["technology"],
        publishedAt: article.publishedAt, imageUrl: article.urlToImage,
      }],
    });
    reply({ status: "ok", totalResults: 1, articles: [headline] });
    const again = await getHeadlines();
    expect(result.ok && result.items[0].id).toBe(again.ok && again.items[0].id);
  });

  it("filters unsafe records, deduplicates and tolerates missing metadata", async () => {
    reply({ status: "ok", totalResults: 150, articles: [
      null, { ...headline, url: "javascript:alert(1)" }, { ...headline, title: " " },
      headline, { ...headline, source: null, author: null, description: null, urlToImage: "data:x", publishedAt: "bad" },
    ] });
    expect(await getHeadlines({ category: "science", page: 10 })).toMatchObject({
      ok: true, pagination: { totalResults: 150, nextPage: null },
      items: [{ source: "example.org", tags: ["science"], description: "", author: undefined,
        imageUrl: undefined, publishedAt: undefined }],
    });
  });

  it("distinguishes empty from wholly unusable", async () => {
    reply({ status: "ok", totalResults: 0, articles: [] });
    reply({ status: "ok", totalResults: 1, articles: [{ ...headline, url: "bad" }] });
    expect(await getHeadlines()).toMatchObject({ ok: true, items: [], pagination: { nextPage: null } });
    expect(await getHeadlines()).toMatchObject({ ok: false, error: "invalid_response" });
  });

  it("rejects unsupported categories, sizes and deep offsets", async () => {
    // @ts-expect-error Simulate untyped caller input.
    expect(await getHeadlines({ category: "unknown" })).toMatchObject({ error: "invalid_input" });
    for (const params of [{ pageSize: 0 }, { pageSize: 101 }, { page: 11 }]) {
      expect(await getHeadlines(params)).toMatchObject({ error: "invalid_input" });
    }
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each([["apiKeyInvalid", "authentication"], ["apiKeyExhausted", "rate_limit"], ["unknown", "upstream"]])(
    "handles JSON error %s", async (code, error) => {
      reply({ status: "error", message: secret, code });
      expect(await getHeadlines()).toEqual({ provider: "newsapi", ok: false, error });
    },
  );
});

describe("popular movies", () => {
  const movie = { id: 42, title: "Orbit" };
  const page = { page: 1, total_pages: 1001, total_results: 20001 };
  it.each([
    ["popular", () => getPopularMovies()],
    ["discovery", () => getPopularMovies({ genres: [99] })],
    ["search", () => getPopularMovies({ q: "orbit" })],
    ["weekly", getWeeklyMovies],
  ] as const)("filters explicit adult records in %s while retaining order and missing flags", async (_, load) => {
    reply({ ...page, results: [movie, { ...movie, id: 43, adult: true }, { ...movie, id: 44, adult: false }] });
    expect(await load()).toMatchObject({ ok: true, items: [{ id: "tmdb:42" }, { id: "tmdb:44" }] });
  });

  it("retains native totals and continuation for a valid adult-only search page", async () => {
    reply({ ...page, results: [{ ...movie, adult: true }] });
    expect(await getPopularMovies({ q: "orbit" })).toMatchObject({
      ok: true, items: [], pagination: { page: 1, totalPages: 1001, totalResults: 20001, nextPage: 2 },
    });
    reply({ ...page, results: [{ adult: true }] });
    expect(await getPopularMovies({ q: "orbit" })).toMatchObject({ ok: false, error: "invalid_response" });
  });

  it("rejects a whitespace-only token without falling back to an API key", async () => {
    vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "  \t ");
    vi.stubEnv("TMDB_API_KEY", "synthetic-legacy-key");
    expect(await getPopularMovies()).toEqual({ provider: "tmdb", ok: false, error: "missing_configuration" });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("stops on an empty movie array while preserving both totals", async () => {
    reply({ ...page, results: [] });
    expect(await getPopularMovies()).toEqual({
      provider: "tmdb", ok: true, items: [],
      pagination: { page: 1, totalPages: 1001, totalResults: 20001, nextPage: null },
    });
  });

  it("uses bearer authentication on v3, native paging and stable detail links", async () => {
    reply({ ...page, results: [{ ...movie, overview: "A journey", poster_path: "/orbit.jpg",
      release_date: "2025-01-01", vote_average: 7.83, vote_count: 10 }] });
    const result = await getPopularMovies();
    expect(String(fetchMock.mock.calls[0][0])).toBe(
      `https://api.themoviedb.org/3/movie/popular?language=en-US&page=1`,
    );
    expect(fetchMock.mock.calls[0][1]?.headers).toEqual({
      Authorization: "Bearer synthetic.payload.signature",
    });
    expect(result).toEqual({
      provider: "tmdb", ok: true, pagination: { page: 1, totalPages: 1001, totalResults: 20001, nextPage: 2 },
      items: [{ type: "movie", id: "tmdb:42", title: "Orbit", description: "A journey", tags: [],
        rating: 7.83, releaseYear: 2025, source: "TMDB", externalUrl: "https://www.themoviedb.org/movie/42",
        imageUrl: "https://image.tmdb.org/t/p/w500/orbit.jpg" }],
    });
  });

  it("preserves mixed-case raster filenames and rejects invalid poster paths", async () => {
    const paths = ["/Art-1.JpG", "/art.png", "/art.svg", "/nested/art.jpg", "/art.jpg?x"];
    reply({ ...page, results: paths.map((poster_path, id) => ({ ...movie, id: id + 1, poster_path })) });
    const result = await getPopularMovies();
    expect(result.ok && result.items.map(item => item.imageUrl)).toEqual([
      "https://image.tmdb.org/t/p/w500/Art-1.JpG", "https://image.tmdb.org/t/p/w500/art.png",
      undefined, undefined, undefined,
    ]);
  });

  it("keeps voted zero, omits unrated scores and stops at 500", async () => {
    reply({ ...page, page: 500, results: [null, movie,
      { ...movie, id: 43, poster_path: null, release_date: "", overview: null, vote_average: 0, vote_count: 0 },
      { ...movie, id: 44, vote_average: 0, vote_count: 1 },
    ] });
    expect(await getPopularMovies({ page: 500 })).toMatchObject({
      ok: true, pagination: { nextPage: null, totalPages: 1001 },
      items: [{ id: "tmdb:42", description: "", rating: undefined },
        { imageUrl: undefined, releaseYear: undefined, rating: undefined }, { rating: 0 }],
    });
    expect(await getPopularMovies({ page: 501 })).toMatchObject({ error: "invalid_input" });
    // @ts-expect-error TMDB controls page size.
    expect(await getPopularMovies({ pageSize: 10 })).toMatchObject({ error: "invalid_input" });
    expect(fetchMock).toHaveBeenCalledTimes(1);
  });

  it("accepts empty pages and rejects malformed records and mismatched pages", async () => {
    reply({ page: 1, total_pages: 0, total_results: 0, results: [] });
    reply({ ...page, results: [{ id: -1 }] });
    reply({ ...page, page: 2, results: [movie] });
    expect(await getPopularMovies()).toMatchObject({ ok: true, items: [], pagination: { nextPage: null } });
    expect(await getPopularMovies()).toMatchObject({ error: "invalid_response" });
    expect(await getPopularMovies()).toMatchObject({ error: "invalid_response" });
  });
});

it("pages through unique simulated posts without credentials or network", async () => {
  vi.stubEnv("NEWS_API_KEY", undefined);
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", undefined);
  const load = () => Promise.all(Array.from({ length: 10 }, (_, i) => getSocialPosts({ page: i + 1 })));
  const pages = await load();
  expect(pages).toEqual(await load());
  expect(pages[0]).toEqual(await getSocialPosts());
  const items = pages.flatMap((result, i) => {
    if (!result.ok) throw Error("Missing social page");
    expect(result.pagination).toEqual({
      page: i + 1, pageSize: 6, totalResults: 60, nextPage: i === 9 ? null : i + 2,
    });
    expect(result.items).toHaveLength(6);
    expect(new Set(result.items.map(item => item.category)).size).toBeGreaterThanOrEqual(5);
    return result.items;
  });
  expect(await getSocialPosts({ page: 11 })).toMatchObject({ ok: true, items: [], pagination: { nextPage: null } });
  expect(await getSocialPosts({ pageSize: 20, page: 2 })).toMatchObject({ items: items.slice(20, 40) });
  expect(await getSocialPosts({ pageSize: 7, page: 9 })).toMatchObject({
    items: items.slice(56), pagination: { nextPage: null },
  });
  expect(new Set(items.map(item => item.id)).size).toBe(60);
  for (const slug of ["tabs", "sound", "garden", "maps", "offline", "frames", "repair"]) {
    expect(items.some(item => item.id === "social:" + slug)).toBe(true);
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

it("keeps social profiles, topics, publication dates and simulated counts consistent", async () => {
  const pages = await Promise.all([1, 2, 3].map(page => getSocialPosts({ page, pageSize: 20 })));
  const profiles = new Map<string, string>();
  const counts: Record<string, number> = {};
  for (const item of pages.flatMap(p => p.ok ? p.items : [])) {
    expect(item).toMatchObject({ type: "social", id: expect.stringMatching(/^social:/),
      source: "Simulated social post", authorHandle: expect.stringMatching(/^@demo_/),
      title: expect.stringMatching(/\S/), description: expect.stringMatching(/\S/),
      authorName: expect.stringMatching(/\S/), tags: expect.arrayContaining([expect.any(String)]),
      engagement: { likes: expect.any(Number), comments: expect.any(Number), shares: expect.any(Number) },
    });
    if (!item.category || !item.publishedAt || !item.engagement) throw Error(item.id);
    counts[item.category] = (counts[item.category] ?? 0) + 1;
    expect(new Date(item.publishedAt).toISOString().replace(".000Z", "Z")).toBe(item.publishedAt);
    for (const count of Object.values(item.engagement)) {
      expect(Number.isInteger(count) && count >= 0).toBe(true);
    }
    const identity = JSON.stringify([item.authorName, item.authorDescriptor]);
    expect(profiles.get(item.authorHandle) ?? identity).toBe(identity);
    profiles.set(item.authorHandle, identity);
  }
  expect(profiles.size).toBe(18);
  expect(counts).toEqual({
    "Technology and AI": 12, "Programming and Development": 10, "Career and Education": 10,
    "Movies and Entertainment": 8, "Science and Innovation": 8, "Business and Startups": 6,
    "Lifestyle and Design": 6,
  });
  expect(fetchMock).not.toHaveBeenCalled();
});

it("rejects invalid social pagination", async () => {
  for (const params of [{ page: 0 }, { page: 1.5 }, { pageSize: -1 }, { pageSize: 21 }]) {
    expect(await getSocialPosts(params)).toMatchObject({ ok: false, error: "invalid_input" });
  }
});

it("discovers popular films in either mapped genre using native pages", async () => {
  reply({ page: 2, total_pages: 4, total_results: 75, results: [{ id: 33, title: "Test" }] });
  expect(await getPopularMovies({ page: 2, genres: [99, 878] })).toMatchObject({
    items: [{ id: "tmdb:33" }], pagination: { nextPage: 3 },
  });
  const [url, init] = fetchMock.mock.calls[0];
  expect(String(url)).toBe("https://api.themoviedb.org/3/discover/movie?language=en-US&page=2&with_genres=99%7C878&sort_by=popularity.desc");
  expect(init?.headers).toMatchObject({ Authorization: "Bearer synthetic.payload.signature" });
});

it("ranks the complete community before slicing and retains all unique posts", async () => {
  const scores: number[] = [];
  const ids = new Set<string>();
  for (let page = 1; page <= 10; page++) {
    const result = await getSocialPosts({ interests: ["lifestyle"], page });
    if (!result.ok) throw Error();
    if (page === 1) expect(result.items.map(post => post.id)).toContain("social:swatches");
    scores.push(...result.items.map(post => relevance(post, ["lifestyle"])));
    result.items.forEach(item => ids.add(item.id));
  }
  expect(scores).toEqual([...scores].sort((a, b) => b - a));
  expect(ids.size).toBe(60);
});

it("rejects unsupported and duplicate movie genre filters before network access", async () => {
  for (const genres of [[123456], [99, 99], []]) {
    expect(await getPopularMovies({ genres })).toMatchObject({ error: "invalid_input" });
  }
  expect(fetchMock).not.toHaveBeenCalled();
});

it.each(["development", "production"] as const)("serves only labeled fictional news in demo mode in %s", async env => {
  vi.stubEnv("NODE_ENV", env);
  vi.stubEnv("FEED_NEWS_SOURCE", "demo");
  vi.stubEnv("TMDB_READ_ACCESS_TOKEN", "");
  const { aggregateFeed } = await import("@/server/feed/aggregate");
  const { parseRequest, parseSearch } = await import("@/server/feed/request");
  const { aggregateTrending } = await import("@/server/feed/trending");
  const { favorite } = await import("@/features/persistence/schema");
  const feed = await aggregateFeed(parseRequest(new URLSearchParams("type=all&sources=news&category=technology&interests=programming"))!);
  expect(feed).toMatchObject({ status: "success", newsMode: "demo", hasMore: false });
  if (feed.status === "error") throw new Error("Demo feed unavailable");
  expect(feed.items).toHaveLength(3);
  expect(feed.items[0].id).toBe("demo-news:code");
  for (const item of feed.items) {
    const saved = favorite.parse({ savedAt: new Date().toISOString(), item }).item;
    expect(saved).toMatchObject({ type: "news", tags: ["technology"], source: "Demo news · Fictional" });
    expect(saved.externalUrl).toBeUndefined();
  }
  const search = await aggregateFeed(parseSearch(new URLSearchParams("type=news&q=LUNAR+orbit"))!);
  expect(search).toMatchObject({ newsMode: "demo", items: [{ id: "demo-news:orbit" }] });
  const general = { tags: ["general"] };
  expect(await aggregateTrending()).toMatchObject({
    sections: { newsapi: { status: "success", items: [general, general, general] } },
  });
  vi.stubEnv("NODE_ENV", "production");
  vi.stubEnv("FEED_NEWS_SOURCE", "newsapi");
  expect(await aggregateTrending()).toMatchObject({
    sections: { newsapi: { status: "failed", error: "disabled" } },
  });
  expect(fetchMock).not.toHaveBeenCalled();
});
