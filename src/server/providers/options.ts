import { z } from "zod";

export const newsCategory = z.enum([
  "business", "entertainment", "general", "health", "science", "sports", "technology",
]);
export const resultWindow = 100;
export const maxMoviePage = 500;
export const maxSocialPage = 1000;
export const socialPageSize = 6;
