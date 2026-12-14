import { normalizeQuery, validQuery } from "@/features/search/query";
import { z } from "zod";
import type { Topic } from "@/features/feed/preferences";
import { newsCategories } from "@/types/content";

export const searchTerm = z.string().refine(validQuery).transform(normalizeQuery);
export const newsCategory = z.enum(newsCategories);
export const resultWindow = 100;
export const maxMoviePage = 500;
export const maxSocialPage = 1000;
export const socialPageSize = 6;

const genreTopics: Record<number, readonly Topic[]> = {
  99: ["career", "science"], // Documentary
  878: ["technology"], // Science Fiction
};

export const movieGenres = Object.keys(genreTopics).map(Number);

export function genresFor(interests: readonly Topic[]) {
  return movieGenres.filter(id => genreTopics[id].some(topic => interests.includes(topic)));
}
