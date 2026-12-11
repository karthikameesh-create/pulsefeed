import { describe, expect, it } from "vitest";
import {
  preferencesReducer,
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

    expect(preferencesReducer({ theme: previousTheme }, setTheme(theme)).theme).toBe(
      theme,
    );
  });
});
