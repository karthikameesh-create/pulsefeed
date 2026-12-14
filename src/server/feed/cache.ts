import "server-only";
import type { ProviderResult } from "../providers/contract";

type Remote = ProviderResult<"newsapi"> | ProviderResult<"tmdb">;
const ttl = { newsapi: 300_000, tmdb: 900_000 };

export function createProviderCache(capacity = 128) {
  const entries = new Map<string, { expires: number; result: Remote }>();
  const pending = new Map<string, Promise<Remote>>();

  return async function cached(key: string, load: () => Promise<Remote>): Promise<Remote> {
    const hit = entries.get(key);
    if (hit && hit.expires > Date.now()) return hit.result;
    entries.delete(key);
    const running = pending.get(key);
    if (running) return running;

    // Only validated keys can reach this map (70 news pages and 2,000 movie pages across four genre combinations).
    const task = Promise.resolve().then(load);
    pending.set(key, task);
    try {
      const result = await task;
      if (result.ok) {
        if (entries.size >= capacity) {
          const oldest = entries.keys().next();
          if (!oldest.done) entries.delete(oldest.value);
        }
        entries.set(key, { result, expires: Date.now() + ttl[result.provider] });
      }
      return result;
    } finally {
      pending.delete(key);
    }
  };
}
