import { setTimeout as delay } from "node:timers/promises";
import type { BrowserContext } from "@playwright/test";
import { sources, topicIds } from "@/features/feed/preferences";
import { normalizeQuery, validQuery } from "@/features/search/query";
import { newsCategories } from "@/types/content";
import { cursorFor, feed, trending, type Scenario } from "../fixtures/responses";

const keys = {
  "/api/feed": ["type", "category", "sources", "interests", "cursor"],
  "/api/search": ["type", "q", "cursor"],
  "/api/trending": [],
};
type Endpoint = keyof typeof keys;

function canonical(value: string | null, registry: readonly string[]) {
  if (value === null) return true;
  const list = registry.filter(id => value.split(",").includes(id));
  return list.length > 0 && list.length < registry.length && list.join(",") === value;
}

function valid(path: Endpoint, p: URLSearchParams) {
  const allowed: readonly string[] = keys[path];
  if ([...p.keys()].some(key => !allowed.includes(key) || p.getAll(key).length !== 1)) return false;
  if (path === "/api/trending") return true;
  const type = p.get("type");
  if (!["all", ...sources].includes(type ?? "")) return false;
  if (path === "/api/search") {
    const q = p.get("q") ?? "";
    return validQuery(q) && normalizeQuery(q) === q;
  }
  const category = p.get("category");
  if (!newsCategories.some(value => value === category)) return false;
  if (type !== "all") return !p.has("sources") && !p.has("interests") &&
    (type === "news" || category === "technology");
  return canonical(p.get("sources"), sources) && canonical(p.get("interests"), topicIds) &&
    (!p.has("sources") || p.get("sources")!.split(",").includes("news") || category === "technology");
}

export async function installMocks(context: BrowserContext, origin: string, errors: string[]) {
  const requests: { path: Endpoint; query: Record<string, string> }[] = [];
  const scenarios: Partial<Record<Endpoint, Scenario>> = {};
  const delays: Partial<Record<Endpoint, number>> = {};
  const gates: Partial<Record<Endpoint, Promise<void>>> = {};
  const issued = new Set<string>();
  const expectedFailures = new Set<string>();

  await context.route("**/*", async route => {
    const request = route.request();
    const url = new URL(request.url());
    const { pathname, searchParams } = url;
    function reject(reason: string) {
      errors.push(reason);
      return route.abort("blockedbyclient");
    }
    if (url.origin !== origin) return reject("External request blocked: " + url.origin);
    if (!Object.hasOwn(keys, pathname)) {
      const asset = pathname.startsWith("/_next/static/") || pathname.startsWith("/art/") ||
        pathname === "/favicon.ico" || pathname === "/icon.svg" || pathname === "/branding/tmdb-logo.svg";
      const localImage = pathname === "/_next/image" && /^\/(?![\/\\])/.test(searchParams.get("url") ?? "");
      if (asset || localImage || ["/", "/settings", "/favorites", "/trending"].includes(pathname)) {
        return route.continue();
      }
      return reject("Unexpected local request: " + pathname);
    }
    const path = pathname as Endpoint;
    if (request.method() !== "GET" || !valid(path, searchParams)) return reject("Unexpected query or method: " + path);
    const cursor = searchParams.get("cursor");
    if (cursor !== null && (!issued.has(cursor) || cursor !== cursorFor(url))) {
      return reject("Unissued or mismatched continuation: " + path);
    }
    requests.push({ path, query: Object.fromEntries(searchParams) });
    const scenario = scenarios[path] ?? "success";
    const body = path === "/api/trending" ? trending(scenario) : feed(url, scenario);
    if (gates[path]) await gates[path];
    if (delays[path]) await delay(delays[path]);
    if ("nextCursor" in body && body.nextCursor) issued.add(body.nextCursor);
    if (body.status === "error") expectedFailures.add(request.url());
    await route.fulfill({ status: body.status === "error" ? 503 : 200, json: body });
  });
  return { requests, scenarios, delays, gates, expectedFailures };
}
