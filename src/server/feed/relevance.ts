import type { ContentItem } from "@/types/content";
import { topics, topicIds, type Topic } from "@/features/feed/preferences";

const keywords: Record<Topic, RegExp> = {
  technology: /\b(technology|tech|ai|artificial intelligence|robotics|mobile)\b/i,
  programming: /\b(programming|developer|code|coding|software|api|debugging|open source|backend)\b/i,
  career: /\b(career|education|mentor|student|study|interviews?|portfolio|hiring)\b/i,
  movies: /\b(movies?|films?|cinema|entertainment|screenplay|documentary)\b/i,
  science: /\b(science|innovation|astronomy|astronomer|experiments?|physics|biology|space)\b/i,
  business: /\b(business|startups?|founder|pricing|revenue|freelancing|customers?)\b/i,
  lifestyle: /\b(lifestyle|design|designer|gardening|gardener|wellness|typography)\b/i,
};

export function relevance(item: ContentItem, interests: readonly Topic[]) {
  if (!interests.length || interests.length === topicIds.length) return 0;
  const social = item.type === "social" ? item : undefined;
  const category = interests.some(id => topics[id] === social?.category);
  const matches = (text: string) => interests.some(id => keywords[id].test(text));
  const text = [item.title, item.description, social?.authorDescriptor].join("\n");
  return (category ? 50 : 0) + (item.tags.some(matches) ? 30 : 0) + (matches(text) ? 20 : 0);
}

export function ranked<T extends ContentItem>(items: readonly T[], interests: readonly Topic[]): T[] {
  // Stable sort keeps editorial/provider order for ties and leaves cached pages untouched.
  return items.map(item => ({ item, score: relevance(item, interests) }))
    .sort((a, b) => b.score - a.score).map(entry => entry.item);
}
