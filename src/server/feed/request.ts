import "server-only";
import { z } from "zod";
import { createHash } from "node:crypto";
import { posts } from "../providers/social-posts";
import { socialPageSize, searchTerm, maxMoviePage, maxSocialPage, newsCategory, resultWindow } from "../providers/options";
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

export function encodeCursor(value: FeedRequest | SearchRequest) {
  const payload = value.v === 2 ? { ...value, q: undefined } : value;
  return Buffer.from(JSON.stringify(payload)).toString("base64url");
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

const searchQuery = z.strictObject({
  q: searchTerm,
  type: filterSchema.shape.type.default("all"),
  cursor: query.shape.cursor,
});
const searchState = z.strictObject({
  v: z.literal(2),
  fingerprint: z.string().length(43),
  type: filterSchema.shape.type,
  newsapi: state.shape.newsapi,
  tmdb: state.shape.tmdb,
  social: z.int().positive().max(Math.ceil(posts.length / socialPageSize)).nullable(),
});
export type SearchRequest = z.infer<typeof searchState> & { q: string };

export function parseSearch(params: URLSearchParams): SearchRequest | null {
  if (params.size > 3 || params.toString().length > 2048) return null;
  const fields = Object.fromEntries(params);
  if (Object.keys(fields).length !== params.size) return null;
  const parsed = searchQuery.safeParse(fields);
  if (!parsed.success) return null;
  const { q, type, cursor } = parsed.data;
  const fingerprint = createHash("sha256").update(q).digest("base64url");
  const initial: SearchRequest = {
    v: 2, fingerprint, type,
    newsapi: includesSource({ type }, "news") ? 1 : null,
    tmdb: includesSource({ type }, "movie") ? 1 : null,
    social: includesSource({ type }, "social") ? 1 : null,
    q,
  };
  if (!cursor) return initial;
  try {
    const page = searchState.parse(JSON.parse(Buffer.from(cursor, "base64url").toString("utf8")));
    if (page.type !== type || page.fingerprint !== fingerprint) return null;
    const request = { ...page, q };
    if (encodeCursor(request) !== cursor || !(page.newsapi || page.tmdb || page.social)) return null;
    for (const key of ["newsapi", "tmdb", "social"] as const) {
      if (initial[key] === null && page[key] !== null) return null;
    }
    return request;
  } catch {
    return null;
  }
}
