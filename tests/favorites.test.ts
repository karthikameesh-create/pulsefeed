import { expect, it } from "vitest";
import {
  addFavorite, removeFavorite, selectFavoriteById, selectFavoriteCount, selectFavorites,
  selectFavoritesByType, selectIsFavorite, toggleFavorite,
} from "@/features/favorites/favorites-slice";
import { sampleFeed } from "@/features/feed/fixtures";
import { resetPreferences, setTheme, toggleContentType } from "@/features/preferences/preferences-slice";
import { makeStore } from "@/store/store";

const [news, , movie, social] = sampleFeed;

it("stores serializable snapshots with optional metadata and keeps the original on duplicate saves", () => {
  const store = makeStore();
  expect(selectFavorites(store.getState())).toEqual([]);
  const items = [
    { ...news, author: "Morgan", externalUrl: "https://example.org/story" },
    movie,
    { ...social, engagement: { likes: 2, comments: 1, shares: 0 } },
  ];
  for (const item of items) {
    const action = addFavorite(item);
    expect(new Date(action.payload.savedAt).toISOString()).toBe(action.payload.savedAt);
    store.dispatch(action);
    store.dispatch(addFavorite({ ...item, title: "Changed" }));
    expect(selectFavoriteById(store.getState(), item.id)).toEqual(action.payload);
    expect(selectFavoritesByType(store.getState(), item.type)).toEqual([action.payload]);
  }
  const state = store.getState();
  expect(selectFavoriteCount(state)).toBe(3);
  expect(JSON.parse(JSON.stringify(state.favorites))).toStrictEqual(state.favorites);
});

it("sorts by descending save time with ascending ID as the tie breaker", () => {
  const store = makeStore();
  for (const item of [social, movie, news]) {
    const action = addFavorite(item);
    action.payload.savedAt = item === news ? "2026-02-02T00:00:00.000Z" : "2026-01-01T00:00:00.000Z";
    store.dispatch(action);
  }
  expect(selectFavorites(store.getState()).map(entry => entry.item)).toEqual([news, movie, social]);
});

it("toggles by ID and safely removes missing or saved items", () => {
  const store = makeStore();
  store.dispatch(toggleFavorite(movie));
  store.dispatch(removeFavorite("unknown"));
  expect(selectIsFavorite(store.getState(), movie.id)).toBe(true);
  store.dispatch(toggleFavorite({ ...movie, title: "Other title" }));
  expect(selectIsFavorite(store.getState(), movie.id)).toBe(false);
  store.dispatch(addFavorite(news));
  store.dispatch(removeFavorite(news.id));
  expect(selectFavoriteCount(store.getState())).toBe(0);
});

it("isolates stores and preserves selector results through preference changes and reset", () => {
  const store = makeStore();
  store.dispatch(addFavorite(news));
  const saved = selectFavorites(store.getState());
  expect(selectFavoriteCount(makeStore().getState())).toBe(0);
  for (const action of [setTheme("light"), toggleContentType("news"), resetPreferences()]) {
    store.dispatch(action);
    expect(selectFavorites(store.getState())).toBe(saved);
    expect(selectIsFavorite(store.getState(), news.id)).toBe(true);
  }
});
