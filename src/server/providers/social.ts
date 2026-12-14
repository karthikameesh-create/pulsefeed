import "server-only";
import { topicIds } from "@/features/feed/preferences";
import { ranked } from "../feed/relevance";
import { searchTerm, maxSocialPage, socialPageSize } from "./options";
import { posts } from "./social-posts";
import { z } from "zod";
import type { ProviderResult } from "./contract";

const recommendations = z.strictObject({
  interests: z.array(z.enum(topicIds)).max(topicIds.length).refine(ids => new Set(ids).size === ids.length).optional(),
  page: z.int().min(1).max(maxSocialPage).default(1),
  pageSize: z.int().min(1).max(20).default(socialPageSize),
});

const input = z.union([recommendations, z.strictObject({
  q: searchTerm, page: recommendations.shape.page, pageSize: recommendations.shape.pageSize,
})]);

function words(value: string): string[] {
  return value.toLowerCase().match(/[\p{L}\p{M}\p{N}_]+/gu) ?? [];
}

function matches(q: string) {
  const phrase = words(q);
  if (!phrase.length) return [];
  const terms = [...new Set(phrase)];
  return posts.map(item => {
    const title = words(item.title);
    const metadata = words([item.authorName, item.authorHandle, item.authorDescriptor, item.category, ...item.tags].join(" "));
    const description = words(item.description);
    // Require every term. A contiguous title phrase outranks any sum of individual hits.
    let score = (" " + title.join(" ") + " ").includes(" " + phrase.join(" ") + " ") ? terms.length * 5 : 0;
    for (const term of terms) {
      if (title.includes(term)) score += 4;
      else if (metadata.includes(term)) score += 2;
      else if (description.includes(term)) score++;
      else return null;
    }
    return { item, score };
  }).filter(entry => entry !== null).sort((a, b) => b.score - a.score).map(entry => entry.item);
}

export async function getSocialPosts(params: z.input<typeof input> = {}): Promise<ProviderResult<"social">> {
  const provider = "social";
  const parsed = input.safeParse(params);
  if (!parsed.success) return { provider, ok: false, error: "invalid_input" };
  const { page, pageSize } = parsed.data;
  const interests = "interests" in parsed.data ? parsed.data.interests : undefined;
  const ordered = "q" in parsed.data ? matches(parsed.data.q) : interests ? ranked(posts, interests) : posts;
  const end = page * pageSize;
  return {
    provider, ok: true,
    items: ordered.slice(end - pageSize, end),
    pagination: { page, pageSize, totalResults: ordered.length, nextPage: end < ordered.length ? page + 1 : null },
  };
}
