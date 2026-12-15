import type { ContentItem } from "./content";

export type ProviderError =
  | "disabled"
  | "missing_configuration"
  | "invalid_input"
  | "authentication"
  | "rate_limit"
  | "timeout"
  | "network"
  | "invalid_response"
  | "upstream";

export type FeedProvider = "newsapi" | "tmdb" | "social";

export type ProviderStatus =
  | { status: "success" | "excluded" | "exhausted" }
  | { status: "failed"; error: ProviderError | "unexpected" };

type FeedMetadata = {
  newsMode: "demo" | "disabled" | "newsapi";
  providers: Record<FeedProvider, ProviderStatus>;
};

export type FeedResponse =
  | (FeedMetadata & { status: "success" | "partial"; items: ContentItem[] } & (
      | { hasMore: true; nextCursor: string }
      | { hasMore: false; nextCursor: null }
    ))
  | (FeedMetadata & { status: "error"; error: "unavailable"; hasMore: false; nextCursor: null })
  | { status: "error"; error: "invalid_request" | "internal" };
