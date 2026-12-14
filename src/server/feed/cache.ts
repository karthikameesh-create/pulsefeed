import "server-only";
import type { ProviderResult } from "../providers/contract";

type Remote = ProviderResult<"newsapi"> | ProviderResult<"tmdb">;
const ttl = { newsapi: 300_000, tmdb: 900_000 };

export function createProviderCache(capacity = 128, lifetime?: number) {
  const entries = new Map<string, { expires: number; result: Remote }>();
  const pending = new Map<string, Promise<Remote>>();

  return async function cached(key: string, load: () => Promise<Remote>): Promise<Remote> {
    const hit = entries.get(key);
    if (hit && hit.expires > Date.now()) return hit.result;
    entries.delete(key);
    const running = pending.get(key);
    if (running) return running;

    // Bound distinct in-flight keys as well as completed pages.
    if (pending.size >= capacity) throw new Error("Provider cache busy");
    const task = Promise.resolve().then(load);
    pending.set(key, task);
    try {
      const result = await task;
      if (result.ok) {
        if (entries.size >= capacity) {
          const oldest = entries.keys().next();
          if (!oldest.done) entries.delete(oldest.value);
        }
        entries.set(key, { result, expires: Date.now() + (lifetime ?? ttl[result.provider]) });
      }
      return result;
    } finally {
      pending.delete(key);
    }
  };
}
