import { z } from "zod";
import { isPoster, localArt } from "@/components/content/image-policy";
import { newsCategories, socialCategories } from "@/types/content";
import { feedArgs, sources, topicIds, topics } from "../feed/preferences";
import { maxContexts, maxOrderSize, orderKey } from "../ordering/ordering-slice";
import { initialState as defaults } from "../preferences/preferences-slice";
import type { Snapshot } from "./restore";

export const maxFavorites = 500;
const theme = z.enum(["dark", "light", "system"]);
const category = z.enum(newsCategories);
// Reject large arrays before Zod allocates an issue for each invalid member.
function boundedArray<T extends z.ZodType>(element: T, limit: number, min = 0) {
  return z.custom<unknown[]>(value => Array.isArray(value) && value.length <= limit)
    .pipe(z.array(element).min(min));
}

const preferences = z.object({
  theme,
  preferredNewsCategory: category,
  enabledContentTypes: boundedArray(z.enum(sources), 32, 1),
  selectedInterests: boundedArray(z.enum(socialCategories), 32),
});

const label = z.string().max(512).refine(value => !!value.trim());
const id = label.refine(value => !(value in Object.prototype));
const link = z.string().max(4096).refine(value => {
  if (!/^https?:\/\/[^/\s]/i.test(value) || /[\s\\]/.test(value)) return false;
  try {
    const url = new URL(value);
    return !url.username && !url.password;
  } catch {
    return false;
  }
});
const fields = {
  id, title: z.string().max(2048).refine(value => !!value.trim()),
  description: z.string().max(16384), source: label,
  tags: boundedArray(label, 64),
  sample: z.boolean().optional(),
  publishedAt: z.iso.datetime({ offset: true }).max(64).optional(),
  externalUrl: link.optional().catch(undefined),
};
const image = z.string().max(2048);
const count = z.int().nonnegative();
export const favorite = z.object({
  savedAt: z.iso.datetime({ precision: 3 }),
  item: z.discriminatedUnion("type", [
    z.object({
      ...fields, type: z.literal("news"), author: label.optional(),
      imageUrl: image.regex(localArt).optional().catch(undefined),
    }),
    z.object({
      ...fields, type: z.literal("movie"),
      releaseYear: z.int().min(1).max(9999).optional(),
      rating: z.number().min(0).max(10).optional(),
      imageUrl: image.refine(src => localArt.test(src) || isPoster(src)).optional().catch(undefined),
    }),
    z.object({
      ...fields, type: z.literal("social"), authorHandle: label,
      authorName: label.optional(), authorDescriptor: label.optional(),
      category: z.enum(socialCategories).optional(),
      engagement: z.object({ likes: count, comments: count, shares: count }).optional(),
    }),
  ]),
});

const identity = z.tuple([
  z.enum(["all", ...sources]), category, z.string().nullable(), z.string().nullable(),
]);
function canonicalKey(key: string) {
  if (key.length > 512) return false;
  try {
    const [type, news, enabled, interests] = identity.parse(JSON.parse(key));
    const types = sources.filter(source => !enabled || enabled.split(",").includes(source));
    const selected = topicIds.filter(topic => interests?.split(",").includes(topic)).map(topic => topics[topic]);
    return types.length > 0 && orderKey(feedArgs(type, news, types, selected)) === key;
  } catch {
    return false;
  }
}

const order = z.tuple([
  z.string().refine(canonicalKey),
  boundedArray(id, maxOrderSize, 1).refine(ids => new Set(ids).size === ids.length),
]);

// Zod strips unknown properties, including extras on provider objects.
export const envelope = z.object({
  version: z.literal(1),
  preferences,
  favorites: z.array(favorite).max(maxFavorites),
  ordering: z.array(order).max(maxContexts),
});

function recoverEntries<T>(raw: unknown, limit: number, schema: z.ZodType<T>, key: (value: T) => string) {
  const entries = new Map<string, T>();
  if (Array.isArray(raw) && raw.length <= limit) {
    for (const value of raw) {
      const result = schema.safeParse(value);
      if (result.success && !entries.has(key(result.data))) entries.set(key(result.data), result.data);
    }
  }
  return [...entries.values()];
}

const recoverPreferences = z.object({
  theme: theme.catch(defaults.theme),
  preferredNewsCategory: category.catch(defaults.preferredNewsCategory),
  enabledContentTypes: preferences.shape.enabledContentTypes.catch(defaults.enabledContentTypes),
  selectedInterests: preferences.shape.selectedInterests.catch(defaults.selectedInterests),
});

export function recover(raw: Record<string, unknown>): Snapshot {
  const input = recoverPreferences.safeParse(raw.preferences);
  const values = input.success ? input.data : defaults;
  return {
    preferences: {
      ...values,
      enabledContentTypes: sources.filter(type => values.enabledContentTypes.includes(type)),
      selectedInterests: socialCategories.filter(topic => values.selectedInterests.includes(topic)),
    },
    favorites: recoverEntries(raw.favorites, maxFavorites, favorite, entry => entry.item.id),
    ordering: recoverEntries(raw.ordering, maxContexts, order, entry => entry[0]),
  };
}
