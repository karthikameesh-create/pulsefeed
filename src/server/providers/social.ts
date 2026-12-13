import "server-only";
import { maxSocialPage, socialPageSize } from "./options";
import { posts } from "./social-posts";
import { z } from "zod";
import type { ProviderResult } from "./contract";

const input = z.strictObject({
  page: z.int().min(1).max(maxSocialPage).default(1),
  pageSize: z.int().min(1).max(20).default(socialPageSize),
});

export async function getSocialPosts(params: z.input<typeof input> = {}): Promise<ProviderResult<"social">> {
  const provider = "social";
  const parsed = input.safeParse(params);
  if (!parsed.success) return { provider, ok: false, error: "invalid_input" };
  const { page, pageSize } = parsed.data;
  const end = page * pageSize;
  return {
    provider, ok: true,
    items: posts.slice(end - pageSize, end),
    pagination: { page, pageSize, totalResults: posts.length, nextPage: end < posts.length ? page + 1 : null },
  };
}
