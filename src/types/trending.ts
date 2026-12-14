import type { ContentItem } from "./content";
import type { FeedProvider, ProviderStatus } from "./feed";

export type TrendingSection =
  | { status: "success"; items: ContentItem[] }
  | (Extract<ProviderStatus, { status: "failed" }> & { items: [] });

type Sections = { sections: Record<FeedProvider, TrendingSection> };
export type TrendingData = Sections & { status: "success" | "partial" };
export type TrendingResponse =
  | TrendingData
  | (Sections & { status: "error"; error: "unavailable" })
  | { status: "error"; error: "invalid_request" | "internal" };
