import "server-only";
import { z } from "zod";
import { maxMoviePage, maxSocialPage, newsCategory, resultWindow } from "../providers/options";
import { canonicalList, sources, topicIds } from "@/features/feed/preferences";

function selection<T extends string>(allowed: readonly T[]) {
  return z.string().max(allowed.join(",").length).transform(value => value.split(","))
    .pipe(z.array(z.enum(allowed)).max(allowed.length))
    .refine(values => new Set(values).size === values.length)
    .transform(values => canonicalList(allowed, values));
}

export const newsPageSize = 10;
const filterSchema = z.strictObject({
  type: z.enum(["all", "news", "movie", "social"]),
  category: newsCategory,
});
const query = filterSchema.partial().extend({
  sources: selection(sources).optional(),
  interests: selection(topicIds).optional(),
  cursor: z.string().max(256).regex(/^[A-Za-z0-9_-]+$/).optional(),
});
const state = z.strictObject({
  v: z.literal(1),
  ...filterSchema.shape,
  sources: z.string().optional(),
  interests: z.string().optional(),
  newsapi: z.int().positive().max(resultWindow / newsPageSize).nullable(),
  tmdb: z.int().positive().max(maxMoviePage).nullable(),
  social: z.int().positive().max(maxSocialPage).nullable(),
});
export type FeedRequest = z.infer<typeof state>;

export function includesSource(request: Pick<FeedRequest, "type" | "sources">, source: typeof sources[number]) {
  if (request.type !== "all") return request.type === source;
  return !request.sources || request.sources.split(",").includes(source);
}

export function encodeCursor(value: FeedRequest) {
  return Buffer.from(JSON.stringify(value)).toString("base64url");
}

export function parseRequest(params: URLSearchParams): FeedRequest | null {
  const fields = Object.fromEntries(params);
  if (Object.keys(fields).length !== params.size) return null;
  if (params.toString().length > 512) return null;
  const parsed = query.safeParse(fields);
  if (!parsed.success) return null;
  const { type = "all", category = "technology", cursor } = parsed.data;
  if (type !== "all" && ("sources" in fields || "interests" in fields)) return null;
  const { sources: selected, interests } = parsed.data;
  const filters = { type, category, sources: selected, interests };
  const initial: FeedRequest = {
    v: 1, ...filters,
    newsapi: includesSource(filters, "news") ? 1 : null,
    tmdb: includesSource(filters, "movie") ? 1 : null,
    social: includesSource(filters, "social") ? 1 : null,
  };
  if (!cursor) return initial;
  try {
    const decoded = state.safeParse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    if (!decoded.success) return null;
    const page = decoded.data;
    // Require canonical encoding, including field order and no extra JSON data.
    if (encodeCursor(page) !== cursor || page.type !== type || page.category !== category) return null;
    if (page.sources !== selected || page.interests !== interests) return null;
    for (const key of ["newsapi", "tmdb", "social"] as const) {
      if (initial[key] === null && page[key] !== null) return null;
    }
    return page;
  } catch {
    return null;
  }
}
