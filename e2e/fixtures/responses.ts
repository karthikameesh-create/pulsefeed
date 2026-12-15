import { createHash } from "node:crypto";
import { sources } from "@/features/feed/preferences";
import type { FeedProvider, FeedResponse, ProviderStatus } from "@/types/feed";
import type { TrendingResponse, TrendingSection } from "@/types/trending";
import { first, second } from "./content";

export type Scenario = "success" | "partial" | "disabled" | "failure" | "failedContinuation" | "oversized" | "recovered";
const providers = { news: "newsapi", movie: "tmdb", social: "social" } as const;

function status(provider: FeedProvider, scenario: Scenario): ProviderStatus {
  if (scenario === "disabled" && provider === "newsapi") return { status: "failed", error: "disabled" };
  if (scenario === "failure" || (scenario === "partial" && provider === "tmdb")) {
    return { status: "failed", error: "timeout" };
  }
  return { status: "success" };
}

export function trending(scenario: Scenario): TrendingResponse {
  function section(type: typeof sources[number]): TrendingSection {
    const result = status(providers[type], scenario);
    return result.status === "failed" ? { ...result, items: [] }
      : { status: "success", items: first.filter(item => item.type === type) };
  }
  const sections = { newsapi: section("news"), tmdb: section("movie"), social: section("social") };
  if (scenario === "failure") return { status: "error", error: "unavailable", sections };
  return { status: Object.values(sections).some(s => s.status === "failed") ? "partial" : "success", sections };
}

// Bind a single opaque continuation to each canonical query, including search.
export function cursorFor(url: URL) {
  const params = new URLSearchParams(url.search);
  params.delete("cursor");
  params.sort();
  return createHash("sha256").update(url.pathname + "?" + params).digest("base64url");
}

export function feed(url: URL, scenario: Scenario): FeedResponse {
  const params = url.searchParams;
  const continuation = params.has("cursor");
  const mode = continuation && scenario === "failedContinuation" ? "failure" : scenario;
  const type = params.get("type");
  const enabled = type === "all" ? params.get("sources")?.split(",") ?? sources : [type];
  function state(kind: typeof sources[number]): ProviderStatus {
    return enabled.includes(kind) ? status(providers[kind], mode) : { status: "excluded" };
  }
  const states = { newsapi: state("news"), tmdb: state("movie"), social: state("social") };
  const meta = {
    providers: states,
    newsMode: mode === "disabled" ? "disabled" as const : "newsapi" as const,
  };
  const terminal = { hasMore: false, nextCursor: null } as const;
  if (!Object.values(states).some(s => s.status === "success")) {
    return { ...meta, ...terminal, status: "error", error: "unavailable" };
  }
  const q = params.get("q")?.toLowerCase() ?? "";
  const matches = (item: typeof first[number]) =>
    states[providers[item.type]].status === "success" && item.title.toLowerCase().includes(q);
  const initial = first.filter(matches);
  const remaining = second.filter(matches);
  let items = continuation || !initial.length ? remaining : initial;
  if (scenario === "oversized") {
    items = items.map(item => item.type === "movie" && item.id === "movie-0"
      ? { ...item, description: "x".repeat(16385) } : item);
  }
  if (scenario === "recovered" && continuation) {
    // Retry page one of TMDB alongside advancing sources and a repeated headline.
    items = [...initial.filter(item => item.type === "movie" || item.id === "news-0"),
      ...remaining.filter(item => item.type !== "movie")];
  }
  const pagination = !continuation && initial.length && remaining.length
    ? { hasMore: true as const, nextCursor: cursorFor(url) } : terminal;
  return {
    ...meta, ...pagination, items,
    status: Object.values(states).some(s => s.status === "failed") ? "partial" : "success",
  };
}
