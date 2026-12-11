interface ContentFields {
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

export interface SocialMediaPost extends ContentFields {
  type: "social";
  authorHandle: string;
}

export type ContentItem = NewsArticle | MovieRecommendation | SocialMediaPost;
