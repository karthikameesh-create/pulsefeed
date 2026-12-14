import { searchTerm, maxMoviePage, movieGenres } from "./options";
import "server-only";
import { z } from "zod";
import type { MovieRecommendation } from "@/types/content";
import type { ProviderResult } from "./contract";
import { requestJson } from "./http";

const recommendations = z.strictObject({
  genres: z.array(z.literal(movieGenres)).min(1).max(movieGenres.length)
    .refine(ids => new Set(ids).size === ids.length).optional(),
  page: z.int().min(1).max(maxMoviePage).default(1),
});
const input = z.union([recommendations, z.strictObject({ q: searchTerm, page: recommendations.shape.page })]);
const envelope = z.object({
  page: z.int().positive(),
  total_pages: z.int().nonnegative(),
  total_results: z.int().nonnegative(),
  results: z.array(z.unknown()),
});
const movie = z.object({
  id: z.int().positive(),
  adult: z.boolean().optional().catch(undefined),
  title: z.string().trim().min(1),
  overview: z.string().nullish(),
  poster_path: z.string().regex(/^\/[\w-]+\.(jpg|jpeg|png|webp)$/i).optional().catch(undefined),
  release_date: z.iso.date().optional().catch(undefined),
  vote_average: z.number().min(0).max(10).nullish(),
  vote_count: z.int().nonnegative().nullish(),
});

export async function getPopularMovies(params: z.input<typeof input> = {}): Promise<ProviderResult<"tmdb">> {
  const provider = "tmdb";
  const parsed = input.safeParse(params);
  if (!parsed.success) return { provider, ok: false, error: "invalid_input" };
  return fetchMovies(parsed.data);
}

export function getWeeklyMovies() {
  return fetchMovies({ weekly: true, page: 1 });
}

async function fetchMovies(options: z.output<typeof input> | { weekly: true; page: 1 }): Promise<ProviderResult<"tmdb">> {
  const provider = "tmdb";
  const token = process.env.TMDB_READ_ACCESS_TOKEN?.trim();
  if (!token) return { provider, ok: false, error: "missing_configuration" };

  const { page } = options;
  const genres = "genres" in options ? options.genres : undefined;
  const weekly = "weekly" in options;
  const path = weekly ? "trending/movie/week"
    : "q" in options ? "search/movie"
    : genres ? "discover/movie" : "movie/popular";
  const url = new URL(path, "https://api.themoviedb.org/3/");
  url.search = new URLSearchParams({ language: "en-US", page: String(page) }).toString();
  if ("q" in options) {
    url.searchParams.set("query", options.q);
    url.searchParams.set("include_adult", "false");
  } else if (genres) {
    url.searchParams.set("with_genres", genres.join("|"));
    url.searchParams.set("sort_by", "popularity.desc");
  }
  const result = await requestJson(url, { Authorization: `Bearer ${token}` });
  if (!result.ok) return { provider, ...result };
  const response = envelope.safeParse(result.data);
  if (!response.success || response.data.page !== page) {
    return { provider, ok: false, error: "invalid_response" };
  }

  const { results, total_pages: totalPages, total_results: totalResults } = response.data;
  const items = new Map<number, MovieRecommendation>();
  let valid = false;
  for (const raw of results) {
    const record = movie.safeParse(raw);
    if (!record.success) continue;
    valid = true;
    const m = record.data;
    if (m.adult === true || (weekly && items.has(m.id))) continue;
    items.set(m.id, {
      type: "movie", id: `tmdb:${m.id}`, title: m.title, description: m.overview ?? "",
      source: "TMDB", tags: [], externalUrl: `https://www.themoviedb.org/movie/${m.id}`,
      imageUrl: m.poster_path ? `https://image.tmdb.org/t/p/w500${m.poster_path}` : undefined,
      releaseYear: m.release_date ? Number(m.release_date.slice(0, 4)) : undefined,
      rating: m.vote_count === 0 ? undefined : m.vote_average ?? undefined,
    });
  }
  if (results.length && !valid) return { provider, ok: false, error: "invalid_response" };
  const nextPage = results.length > 0 && page < Math.min(totalPages, maxMoviePage) ? page + 1 : null;
  return { provider, ok: true, items: [...items.values()], pagination: { page, totalPages, totalResults, nextPage } };
}
