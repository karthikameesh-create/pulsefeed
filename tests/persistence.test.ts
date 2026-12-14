// @vitest-environment jsdom
import { afterEach, expect, it, vi } from "vitest";
import { addFavorite, selectFavorites } from "@/features/favorites/favorites-slice";
import { sampleFeed } from "@/features/feed/fixtures";
import { maxContexts, maxOrderSize, orderKey, resetOrder, setOrder } from "@/features/ordering/ordering-slice";
import { createPersistence, decode, maxLength, storageKey } from "@/features/persistence/storage";
import { maxFavorites, recover } from "@/features/persistence/schema";
import { initialState, resetPreferences, setTheme, toggleContentType } from "@/features/preferences/preferences-slice";
import { submitSearch } from "@/features/search/search-state";
import { contentApi } from "@/services/content-api";
import { makeStore } from "@/store/store";

const savedAt = "2026-01-01T10:00:00.000Z";
const entry = { savedAt, item: { ...sampleFeed[0], sample: true } };
const context = orderKey({ type: "all", category: "business", sources: "news,movie", interests: "movies" });
const other = orderKey({ type: "movie", category: "technology" });
const order = [context, ["stale", "tmdb:1"]];
const snapshot = {
  version: 1, preferences: { ...initialState, theme: "light" },
  favorites: [entry], ordering: [order],
};

afterEach(() => {
  vi.restoreAllMocks();
  localStorage.removeItem(storageKey);
});

it("starts with defaults on absent, empty, malformed and non-object input", () => {
  for (const raw of [null, "", "{", "[]", "null", "42", "{}"]) {
    expect(decode(raw)).toEqual({ blocked: false });
  }
  expect(decode(JSON.stringify(snapshot))).toEqual({ blocked: false, snapshot: {
    preferences: snapshot.preferences, favorites: [entry], ordering: [order],
  } });
});

it("recovers preferences by field and preserves an intentional empty selection", () => {
  expect(recover({ preferences: { theme: "pink", enabledContentTypes: [], selectedInterests: [],
    preferredNewsCategory: "other" } }).preferences).toEqual({ ...initialState, selectedInterests: [] });
  expect(recover({ preferences: { enabledContentTypes: ["social", "movie", "social"],
    selectedInterests: ["invalid"] } }).preferences).toEqual({ ...initialState, enabledContentTypes: ["movie", "social"] });
});

it("isolates malformed favorites, strips unsafe links and keeps the first valid ID", () => {
  const bad = [
    { id: "__proto__" }, { id: " " }, { type: "unknown" }, { title: "" }, { tags: [1] },
    { source: null }, { description: null }, { type: "movie", rating: 11 },
    { type: "social" }, { type: "social", authorHandle: "@a", engagement: { likes: -1, shares: 0, comments: 0 } },
    { publishedAt: "yesterday" }, { sample: 1 },
  ];
  const result = recover({ ...snapshot, favorites: [
    ...bad.map(fields => ({ savedAt, item: { ...entry.item, ...fields, title: fields.title ?? "Invalid" } })),
    { ...entry, savedAt: "invalid", item: sampleFeed[2] },
    { savedAt, item: { ...entry.item, externalUrl: "javascript:alert(1)", imageUrl: "https://bad.example/a" } },
    entry,
  ] });
  expect(result.favorites).toEqual([{ savedAt, item: { ...entry.item, imageUrl: undefined } }]);
  expect(result.preferences.theme).toBe("light");
  expect(result.ordering).toEqual([order]);
});

it("keeps normalized poster metadata and excludes unknown fields and credentialed links", () => {
  const imageUrl = "https://image.tmdb.org/t/p/w500/abc.jpg";
  const item = { ...sampleFeed[2], imageUrl, externalUrl: "https://user:pass@example.org", token: "secret" };
  expect(recover({ favorites: [{ item, savedAt }] }).favorites).toEqual([{ savedAt, item: { ...sampleFeed[2], imageUrl } }]);
});

it("checks canonical tuple identity, unique IDs, and collection bounds", () => {
  const invalid = ["__proto__", "[", context.replace("news,movie", "movie,news"),
    context.replace("movies", "unknown"), other.replace("technology", "business")];
  const ids = Array.from({ length: maxOrderSize }, (_, i) => String(i));
  expect(recover({ ordering: [
    ...invalid.map(key => [key, ["a"]]), [context, ["a", "a"]], [context, [" "]],
    [context, [...ids, "extra"]], order, [other, ids],
  ] }).ordering).toEqual([order, [other, ids]]);
  expect(recover({ ...snapshot, ordering: Array(maxContexts + 1).fill(order) }).ordering).toEqual([]);
  expect(recover({ ...snapshot, favorites: Array(maxFavorites + 1).fill(entry) }).favorites).toEqual([]);
});

it("restores atomically, respects adapter order, and persists scoped resets across stores", () => {
  const second = { savedAt, item: sampleFeed[2] };
  const newest = { savedAt: "2026-02-01T00:00:00.000Z", item: sampleFeed[3] };
  localStorage.setItem(storageKey, JSON.stringify({ ...snapshot, favorites: [entry, second, newest],
    ordering: [order, [other, ["b"]]] }));
  const store = makeStore();
  const independent = makeStore();
  const writes = vi.spyOn(Storage.prototype, "setItem");
  const connect = createPersistence(store);
  const stop = connect(vi.fn());
  expect(writes).not.toHaveBeenCalled();
  expect(selectFavorites(store.getState())).toEqual([newest, second, entry]);
  expect(independent.getState().favorites.ids).toEqual([]);
  expect(store.getState().preferences.theme).toBe("light");
  store.dispatch(resetPreferences());
  store.dispatch(resetOrder(other));
  stop?.();
  store.dispatch(setTheme("system"));
  expect(writes).toHaveBeenCalledTimes(2);
  const refreshed = makeStore();
  createPersistence(refreshed)(vi.fn())?.();
  expect(refreshed.getState().preferences).toEqual(initialState);
  expect(refreshed.getState().ordering.orders).toEqual({ [context]: order[1] });
  expect(selectFavorites(refreshed.getState())).toEqual([newest, second, entry]);
});

it("writes only the allowlist on relevant edits, including after reconnect", () => {
  const store = makeStore();
  const connect = createPersistence(store);
  const writes = vi.spyOn(Storage.prototype, "setItem");
  connect(vi.fn())?.();
  const stop = connect(vi.fn());
  store.dispatch(submitSearch("private query"));
  store.dispatch(contentApi.util.resetApiState());
  expect(writes).not.toHaveBeenCalled();
  store.dispatch(addFavorite(entry.item));
  store.dispatch(setOrder({ context, ids: ["b", "a"] }));
  store.dispatch(setTheme("system"));
  expect(writes).toHaveBeenCalledTimes(3);
  expect(JSON.parse(localStorage.getItem(storageKey)!)).toEqual({
    version: 1, preferences: { ...initialState, theme: "system" },
    favorites: selectFavorites(store.getState()), ordering: [[context, ["b", "a"]]],
  });
  stop?.();
});

it("preserves oversized or unsupported data, including upgrades from another tab", () => {
  for (const raw of ['{"version":2}', "x".repeat(maxLength + 1)]) {
    localStorage.setItem(storageKey, raw);
    const store = makeStore();
    const status = vi.fn();
    createPersistence(store)(status);
    store.dispatch(setTheme("light"));
    expect(status).toHaveBeenCalledWith("blocked");
    expect(localStorage.getItem(storageKey)).toBe(raw);
  }
  localStorage.removeItem(storageKey);
  const store = makeStore();
  const stop = createPersistence(store)(vi.fn());
  localStorage.setItem(storageKey, '{"version":3}');
  store.dispatch(setTheme("light"));
  expect(localStorage.getItem(storageKey)).toBe('{"version":3}');
  stop?.();
});

it("continues in memory when reads are denied", () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error(); });
  const writes = vi.spyOn(Storage.prototype, "setItem");
  const status = vi.fn();
  const store = makeStore();
  createPersistence(store)(status);
  store.dispatch(toggleContentType("movie"));
  expect(store.getState().preferences.enabledContentTypes).toEqual(["news", "social"]);
  expect(status).toHaveBeenCalledWith("blocked");
  expect(writes).not.toHaveBeenCalled();
});

it.each(["QuotaExceededError", "SecurityError"])("retains previous data and retries after %s", name => {
  const original = JSON.stringify(snapshot);
  localStorage.setItem(storageKey, original);
  const store = makeStore();
  const status = vi.fn();
  const stop = createPersistence(store)(status);
  vi.spyOn(Storage.prototype, "setItem").mockImplementationOnce(() => { throw new DOMException("", name); });
  store.dispatch(setTheme("system"));
  expect(status).toHaveBeenLastCalledWith("unsaved");
  expect(localStorage.getItem(storageKey)).toBe(original);
  expect(store.getState().preferences.theme).toBe("system");
  store.dispatch(setTheme("dark"));
  expect(status).toHaveBeenLastCalledWith("ready");
  stop?.();
});

it("keeps an oversized edit in Redux and resumes saving once it fits", () => {
  const store = makeStore();
  const status = vi.fn();
  const stop = createPersistence(store)(status);
  store.dispatch(setTheme("light"));
  const original = localStorage.getItem(storageKey);
  const ids = Array.from({ length: maxOrderSize }, (_, i) => "a".repeat(500) + i);
  store.dispatch(setOrder({ context, ids }));
  expect(store.getState().ordering.orders[context]).toHaveLength(maxOrderSize);
  expect(status).toHaveBeenLastCalledWith("unsaved");
  expect(localStorage.getItem(storageKey)).toBe(original);
  store.dispatch(resetOrder(context));
  expect(status).toHaveBeenLastCalledWith("ready");
  stop?.();
});
