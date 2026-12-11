import { expect, it } from "vitest";
import { setTheme } from "@/features/preferences/preferences-slice";
import { contentApi } from "@/services/content-api";
import { makeStore } from "@/store/store";

it("keeps preference updates isolated between stores", () => {
  const first = makeStore();
  const second = makeStore();

  first.dispatch(setTheme("light"));

  expect(first.getState().preferences.theme).toBe("light");
  expect(second.getState().preferences.theme).toBe("dark");
});

it("registers the API reducer and middleware in the store", () => {
  const store = makeStore();

  store.dispatch(contentApi.util.resetApiState());

  expect(store.getState()[contentApi.reducerPath].config.middlewareRegistered).toBe(
    true,
  );
});
