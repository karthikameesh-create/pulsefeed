import type { ContentItem, NewsCategory, SocialCategory } from "@/types/content";

export const sources = ["news", "movie", "social"] as const;
export const topics = {
  technology: "Technology and AI",
  programming: "Programming and Development",
  career: "Career and Education",
  movies: "Movies and Entertainment",
  science: "Science and Innovation",
  business: "Business and Startups",
  lifestyle: "Lifestyle and Design",
} as const satisfies Record<string, SocialCategory>;
export type Topic = keyof typeof topics;
export const topicIds = Object.keys(topics) as Topic[];

// Both the client and the validated request use registry order. Omission means broad.
export function canonicalList<T extends string>(allowed: readonly T[], selected: readonly T[]) {
  const values = allowed.filter(value => selected.includes(value));
  return !values.length || values.length === allowed.length ? undefined : values.join(",");
}

export interface FeedArgs {
  type: ContentItem["type"] | "all";
  category: NewsCategory;
  sources?: string;
  interests?: string;
}

export function feedArgs(
  type: ContentItem["type"] | "all", preferred: NewsCategory,
  enabled: readonly ContentItem["type"][], selected: readonly SocialCategory[],
): FeedArgs {
  const category = type === "news" || (type === "all" && enabled.includes("news"))
    ? preferred : "technology";
  if (type !== "all") return { type, category };
  return {
    type, category,
    sources: canonicalList(sources, enabled),
    interests: canonicalList(topicIds, topicIds.filter(id => selected.includes(topics[id]))),
  };
}
