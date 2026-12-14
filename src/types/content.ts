interface ContentFields {
  sample?: boolean;
  /** Stable identifier unique across content types and providers. */
  id: string;
  title: string;
  description: string;
  imageUrl?: string;
  source: string;
  externalUrl?: string;
  /** ISO 8601 timestamp when supplied by the source. */
  publishedAt?: string;
  tags: readonly string[];
}

export interface NewsArticle extends ContentFields {
  type: "news";
  author?: string;
}

export interface MovieRecommendation extends ContentFields {
  type: "movie";
  releaseYear?: number;
  /** Normalized score on a 0–10 scale. */
  rating?: number;
}

export const socialCategories = [
  "Technology and AI",
  "Programming and Development",
  "Career and Education",
  "Movies and Entertainment",
  "Science and Innovation",
  "Business and Startups",
  "Lifestyle and Design",
] as const;
export type SocialCategory = (typeof socialCategories)[number];

export const newsCategories = [
  "business", "entertainment", "general", "health", "science", "sports", "technology",
] as const;
export type NewsCategory = (typeof newsCategories)[number];

export interface SocialMediaPost extends ContentFields {
  type: "social";
  authorHandle: string;
  authorName?: string;
  authorDescriptor?: string;
  category?: SocialCategory;
  engagement?: { likes: number; comments: number; shares: number };
}

export type ContentItem = NewsArticle | MovieRecommendation | SocialMediaPost;
