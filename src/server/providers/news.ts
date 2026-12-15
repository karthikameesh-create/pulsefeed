import "server-only";
import { demoHeadlines } from "./demo-news";
import { getNewsMode } from "./news-policy";
import { searchTerm, newsCategory, resultWindow } from "./options";
import { createHash } from "node:crypto";
import { isExternalUrl } from "@/lib/external-url";
import { z } from "zod";
import type { NewsArticle } from "@/types/content";
import type { ProviderError, ProviderResult } from "./contract";
import { requestJson } from "./http";

const paging = {
  page: z.int().positive().default(1),
  pageSize: z.int().min(1).max(100).default(10),
};
const input = z.union([
  z.strictObject({ ...paging, category: newsCategory.default("technology") }),
  z.strictObject({ ...paging, q: searchTerm }),
]).refine(({ page, pageSize }) => (page - 1) * pageSize < resultWindow);

const errorEnvelope = z.object({ status: z.literal("error"), code: z.string() });
const envelope = z.discriminatedUnion("status", [
  z.object({ status: z.literal("ok"), totalResults: z.int().nonnegative(), articles: z.array(z.unknown()) }),
  errorEnvelope,
]);

const link = z.string().trim().refine(isExternalUrl);
const article = z.object({
  title: z.string().trim().min(1).refine((title) => title !== "[Removed]"),
  url: link,
  description: z.string().nullish(),
  author: z.string().trim().nullish(),
  source: z.object({ name: z.string().trim().nullish() }).nullish(),
  urlToImage: link.optional().catch(undefined),
  publishedAt: z.iso.datetime({ offset: true }).optional().catch(undefined),
});

function classify(code: string): ProviderError | undefined {
  switch (code) {
    case "apiKeyDisabled":
    case "apiKeyInvalid":
    case "apiKeyMissing": return "authentication";
    case "apiKeyExhausted":
    case "rateLimited": return "rate_limit";
    case "parameterInvalid":
    case "parametersMissing":
    case "sourcesTooMany":
    case "sourceDoesNotExist":
    case "maximumResultsReached": return "invalid_input";
    default: return undefined;
  }
}

export async function getHeadlines(params: z.input<typeof input> = {}): Promise<ProviderResult<"newsapi">> {
  const provider = "newsapi";
  const parsed = input.safeParse(params);
  if (!parsed.success) return { provider, ok: false, error: "invalid_input" };
  const search = "q" in parsed.data;
  const mode = getNewsMode();
  if (mode === "demo") return demoHeadlines(parsed.data);
  if (mode === "disabled") {
    return { provider, ok: false, error: "disabled" };
  }
  const key = process.env.NEWS_API_KEY?.trim();
  if (!key) return { provider, ok: false, error: "missing_configuration" };

  const { page, pageSize } = parsed.data;
  const url = new URL(search ? "everything" : "top-headlines", "https://newsapi.org/v2/");
  url.search = new URLSearchParams({
    ...("q" in parsed.data ? { q: parsed.data.q, sortBy: "relevancy" } : { category: parsed.data.category }),
    language: "en", page: String(page), pageSize: String(pageSize),
  }).toString();
  const result = await requestJson(url, { "X-Api-Key": key }, (data) => {
    const error = errorEnvelope.safeParse(data);
    return error.success ? classify(error.data.code) : undefined;
  });
  if (!result.ok) return { provider, ...result };
  const response = envelope.safeParse(result.data);
  if (!response.success) return { provider, ok: false, error: "invalid_response" };
  if (response.data.status === "error") {
    return { provider, ok: false, error: classify(response.data.code) ?? "upstream" };
  }

  const { totalResults, articles } = response.data;
  const items = new Map<string, NewsArticle>();
  for (const raw of articles) {
    const record = article.safeParse(raw);
    if (!record.success) continue;
    const a = record.data;
    const id = "newsapi:" + createHash("sha256").update(a.url).digest("hex");
    items.set(id, {
      type: "news", id, title: a.title, externalUrl: a.url,
      source: a.source?.name || new URL(a.url).hostname,
      description: a.description ?? "", author: a.author || undefined,
      imageUrl: a.urlToImage, publishedAt: a.publishedAt, tags: "category" in parsed.data ? [parsed.data.category] : [],
    });
  }
  if (articles.length && !items.size) return { provider, ok: false, error: "invalid_response" };
  const nextPage = articles.length > 0 && page * pageSize < Math.min(totalResults, resultWindow) ? page + 1 : null;
  return { provider, ok: true, items: [...items.values()], pagination: { page, pageSize, totalResults, nextPage } };
}
