import "server-only";
import type { ContentItem, SocialMediaPost } from "@/types/content";
import type { TrendingResponse, TrendingSection } from "@/types/trending";
import { posts } from "../providers/social-posts";
import { getWeeklyMovies } from "../providers/tmdb";
import { cached, headlines } from "./retrieval";
import { getNewsMode } from "../providers/news-policy";

export function engagementScore({ engagement }: SocialMediaPost) {
  return (engagement?.likes ?? 0) + 2 * (engagement?.comments ?? 0) + 3 * (engagement?.shares ?? 0);
}

function timestamp(item: ContentItem) {
  const time = Date.parse(item.publishedAt ?? "");
  return Number.isFinite(time) ? time : Number.MIN_SAFE_INTEGER;
}

async function section(load: () => Promise<TrendingSection>): Promise<TrendingSection> {
  try {
    const result = await load();
    if (result.status === "failed") return result;
    const unique = new Map<string, ContentItem>();
    for (const item of result.items) {
      if (!unique.has(item.id)) unique.set(item.id, item);
      if (unique.size === 6) break;
    }
    return { status: "success", items: [...unique.values()] };
  } catch {
    return { status: "failed", error: "unexpected", items: [] };
  }
}

export async function aggregateTrending(): Promise<TrendingResponse> {
  // Stable sorts preserve provider or dataset order on ties, including undated headlines.
  const [newsapi, tmdb, social] = await Promise.all([
    section(async () => {
      if (getNewsMode() === "disabled") return { status: "failed", error: "disabled", items: [] };
      const result = await headlines("general", 1);
      if (!result.ok) return { status: "failed", error: result.error, items: [] };
      return { status: "success", items: [...result.items].sort((a, b) => timestamp(b) - timestamp(a)) };
    }),
    section(async () => {
      const result = await cached("tmdb:v3:trending:movie:week:en-US:1", getWeeklyMovies);
      if (!result.ok) return { status: "failed", error: result.error, items: [] };
      return { status: "success", items: result.items };
    }),
    section(async () => ({
      status: "success", items: [...posts].sort((a, b) => engagementScore(b) - engagementScore(a)),
    })),
  ]);
  const sections = { newsapi, tmdb, social };
  const failures = Object.values(sections).filter(s => s.status === "failed").length;
  if (failures === 3) return { status: "error", error: "unavailable", sections };
  return { status: failures ? "partial" : "success", sections };
}
