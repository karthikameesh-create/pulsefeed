import type { ProviderError } from "@/types/feed";
export type { ProviderError } from "@/types/feed";
import type { MovieRecommendation, NewsArticle, SocialMediaPost } from "@/types/content";

type Providers = {
  newsapi: { item: NewsArticle; pagination: { pageSize: number } };
  tmdb: { item: MovieRecommendation; pagination: { totalPages: number } };
  social: { item: SocialMediaPost; pagination: { pageSize: number } };
};

export type ProviderResult<P extends keyof Providers> = { provider: P } & (
  | { ok: false; error: ProviderError }
  | {
      ok: true;
      items: Providers[P]["item"][];
      pagination: Providers[P]["pagination"] & {
        page: number;
        totalResults: number;
        nextPage: number | null;
      };
    }
);
