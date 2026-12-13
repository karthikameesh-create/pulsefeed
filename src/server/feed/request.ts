import "server-only";
import { z } from "zod";
import { maxMoviePage, maxSocialPage, newsCategory, resultWindow } from "../providers/options";

export const newsPageSize = 10;
const filters = z.strictObject({
  type: z.enum(["all", "news", "movie", "social"]),
  category: newsCategory,
});
const query = filters.partial().extend({
  cursor: z.string().max(256).regex(/^[A-Za-z0-9_-]+$/).optional(),
});
const state = z.strictObject({
  v: z.literal(1),
  ...filters.shape,
  newsapi: z.int().positive().max(resultWindow / newsPageSize).nullable(),
  tmdb: z.int().positive().max(maxMoviePage).nullable(),
  social: z.int().positive().max(maxSocialPage).nullable(),
});
export type FeedRequest = z.infer<typeof state>;

export function encodeCursor(value: FeedRequest) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function parseRequest(params: URLSearchParams): FeedRequest | null {
  const fields = Object.fromEntries(params);
  if (Object.keys(fields).length !== params.size) return null;
  const parsed = query.safeParse(fields);
  if (!parsed.success) return null;
  const { type = "all", category = "technology", cursor } = parsed.data;
  const initial: FeedRequest = {
    v: 1, type, category,
    newsapi: type === "all" || type === "news" ? 1 : null,
    tmdb: type === "all" || type === "movie" ? 1 : null,
    social: type === "all" || type === "social" ? 1 : null,
  };
  if (!cursor) return initial;
  try {
    const decoded = state.safeParse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    if (!decoded.success) return null;
    const page = decoded.data;
    // Require canonical encoding, including field order and no extra JSON data.
    if (encodeCursor(page) !== cursor || page.type !== type || page.category !== category) return null;
    for (const key of ["newsapi", "tmdb", "social"] as const) {
      if (initial[key] === null && page[key] !== null) return null;
    }
    return page;
  } catch {
    return null;
  }
}
