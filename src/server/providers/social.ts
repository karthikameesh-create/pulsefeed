import "server-only";
import { topicIds } from "@/features/feed/preferences";
import { ranked } from "../feed/relevance";
import { maxSocialPage, socialPageSize } from "./options";
import { posts } from "./social-posts";
import { z } from "zod";
import type { ProviderResult } from "./contract";

const input = z.strictObject({
  interests: z.array(z.enum(topicIds)).max(topicIds.length).refine(ids => new Set(ids).size === ids.length).optional(),
  page: z.int().min(1).max(maxSocialPage).default(1),
  pageSize: z.int().min(1).max(20).default(socialPageSize),
});

export async function getSocialPosts(params: z.input<typeof input> = {}): Promise<ProviderResult<"social">> {
  const provider = "social";
  const parsed = input.safeParse(params);
  if (!parsed.success) return { provider, ok: false, error: "invalid_input" };
  const { page, pageSize, interests } = parsed.data;
  const ordered = interests ? ranked(posts, interests) : posts;
  const end = page * pageSize;
  return {
    provider, ok: true,
    items: ordered.slice(end - pageSize, end),
    pagination: { page, pageSize, totalResults: posts.length, nextPage: end < posts.length ? page + 1 : null },
  };
}
