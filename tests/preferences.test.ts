import { makeStore } from "@/store/store";
import { socialCategories } from "@/types/content";
import { describe, expect, it } from "vitest";
import {
  preferencesReducer,
  resetPreferences, selectEnabledContentTypes, selectPreferredNewsCategory, selectSelectedInterests,
  selectTheme, setPreferredNewsCategory, toggleContentType, toggleInterest,
  setTheme,
  type Theme,
} from "@/features/preferences/preferences-slice";

describe("preferences reducer", () => {
  it("defaults to dark mode", () => {
    expect(preferencesReducer(undefined, { type: "test/initialize" }).theme).toBe(
      "dark",
    );
  });

  it.each<Theme>(["light", "dark", "system"])("sets the theme to %s", (theme) => {
    const previousTheme = theme === "dark" ? "light" : "dark";

    expect(preferencesReducer(preferencesReducer(undefined, setTheme(previousTheme)), setTheme(theme)).theme).toBe(
      theme,
    );
  });
});

it("selects broad defaults and the existing headline category", () => {
  const state = makeStore().getState();
  expect(selectTheme(state)).toBe("dark");
  expect(selectEnabledContentTypes(state)).toEqual(["news", "movie", "social"]);
  expect(selectSelectedInterests(state)).toEqual(socialCategories);
  expect(selectPreferredNewsCategory(state)).toBe("technology");
});

it("protects the last type and re-enables types without duplicates", () => {
  const store = makeStore();
  store.dispatch(toggleContentType("news"));
  store.dispatch(toggleContentType("movie"));
  store.dispatch(toggleContentType("social"));
  expect(selectEnabledContentTypes(store.getState())).toEqual(["social"]);
  for (let i = 0; i < 3; i++) store.dispatch(toggleContentType("movie"));
  expect(selectEnabledContentTypes(store.getState())).toEqual(["social", "movie"]);
});

it("allows zero interests and toggles each topic independently without duplicates", () => {
  const store = makeStore();
  for (const category of socialCategories) store.dispatch(toggleInterest(category));
  expect(selectSelectedInterests(store.getState())).toEqual([]);
  for (let i = 0; i < 3; i++) store.dispatch(toggleInterest("Career and Education"));
  expect(selectSelectedInterests(store.getState())).toEqual(["Career and Education"]);
});

it("isolates all changes and resets only preferences", () => {
  const store = makeStore();
  const other = makeStore();
  const defaults = other.getState().preferences;
  store.dispatch(setPreferredNewsCategory("health"));
  store.dispatch(setTheme("system"));
  store.dispatch(toggleInterest("Technology and AI"));
  store.dispatch(toggleContentType("movie"));
  expect(selectPreferredNewsCategory(store.getState())).toBe("health");
  expect(other.getState().preferences).toEqual(defaults);
  const api = store.getState().pulseFeedApi;
  store.dispatch(resetPreferences());
  expect(store.getState().preferences).toEqual(defaults);
  expect(store.getState().pulseFeedApi).toBe(api);
});
