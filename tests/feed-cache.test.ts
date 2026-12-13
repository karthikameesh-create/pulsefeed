import { afterEach, expect, it, vi } from "vitest";
import { createProviderCache } from "@/server/feed/cache";
import type { ProviderResult } from "@/server/providers/contract";

const pagination = { page: 1, nextPage: null, totalResults: 0 };
const news: ProviderResult<"newsapi"> = {
  provider: "newsapi", ok: true, items: [], pagination: { ...pagination, pageSize: 10 },
};
const movies: ProviderResult<"tmdb"> = {
  provider: "tmdb", ok: true, items: [], pagination: { ...pagination, totalPages: 0 },
};

afterEach(() => { vi.useRealTimers(); });

it.each([[news, 300_000], [movies, 900_000]] as const)("expires $provider at its TTL", async (result, ttl) => {
  vi.useFakeTimers();
  vi.setSystemTime(0);
  const cached = createProviderCache();
  const load = vi.fn(async () => result);
  await cached("key", load);
  vi.setSystemTime(ttl - 1);
  expect(await cached("key", load)).toEqual(result);
  expect(load).toHaveBeenCalledTimes(1);
  vi.setSystemTime(ttl);
  await cached("key", load);
  expect(load).toHaveBeenCalledTimes(2);
});

it("evicts the oldest insertion at capacity", async () => {
  const cached = createProviderCache(2);
  const load = vi.fn(async () => news);
  for (const key of ["a", "b", "c", "b", "c", "a"]) await cached(key, load);
  expect(load).toHaveBeenCalledTimes(4);
});

it("shares rejected work, releases the key and never caches a returned failure", async () => {
  const cached = createProviderCache();
  const load = vi.fn<() => Promise<ProviderResult<"newsapi">>>()
    .mockRejectedValueOnce(Error("offline"))
    .mockResolvedValueOnce({ provider: "newsapi", ok: false, error: "network" })
    .mockResolvedValue(news);
  const pending = await Promise.allSettled([cached("a", load), cached("a", load)]);
  expect(pending.map(result => result.status)).toEqual(["rejected", "rejected"]);
  expect(load).toHaveBeenCalledTimes(1);
  expect(await cached("a", load)).toMatchObject({ ok: false });
  expect(await cached("a", load)).toEqual(news);
  expect(load).toHaveBeenCalledTimes(3);
});
