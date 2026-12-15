import { envelope } from "@/features/persistence/schema";
import { storageKey } from "@/features/persistence/storage";
import { first, second } from "./fixtures/content";
import { test, expect } from "./support/test";

const saved = second[1];
const snapshot = envelope.parse({
  version: 1,
  preferences: {
    theme: "light", enabledContentTypes: ["news", "social"],
    selectedInterests: [], preferredNewsCategory: "science",
  },
  favorites: [{ item: saved, savedAt: "2025-05-01T00:00:00.000Z" }],
  ordering: [],
});

for (const [path, heading] of [
  ["/", "Your daily pulse."], ["/settings", "Settings"],
  ["/favorites", "Favorites"], ["/trending", "Trending"],
]) {
  test(`Direct ${path} restores light theme and one favorite without hydration errors`, async ({ page, api, baseURL }) => {
    await page.addInitScript(({ key, value, origin }) => {
      if (location.origin === origin) localStorage.setItem(key, value);
    }, { key: storageKey, value: JSON.stringify(snapshot), origin: new URL(baseURL!).origin });
    await page.goto(path);
    await expect(page).toHaveURL(path);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
    await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
    await expect(page.getByRole("link", { name: "Favorites 1 saved", exact: true })).toBeVisible();

    if (path === "/") {
      await expect(page.getByRole("article")).toHaveCount(4);
      await expect(page.getByRole("heading", { name: first[2].title })).toBeVisible();
      expect(api.requests.filter(r => r.path === "/api/feed")).toEqual([
        { path: "/api/feed", query: { type: "all", category: "science", sources: "news,social" } },
      ]);
    } else if (path === "/settings") {
      await expect(page.getByRole("checkbox", { name: "News" })).toBeChecked();
      await expect(page.getByRole("checkbox", { name: "Movies" })).not.toBeChecked();
      await expect(page.getByRole("checkbox", { name: "Social" })).toBeChecked();
      await expect(page.getByText("0 of 7 selected")).toBeVisible();
      await expect(page.getByRole("combobox", { name: "Preferred headline category" })).toHaveValue("science");
      await expect(page.getByRole("radio", { name: "Light" })).toBeChecked();
    } else if (path === "/favorites") {
      await expect(page.getByRole("heading", { name: saved.title })).toBeVisible();
      await expect(page.getByRole("button", { name: "Bookmark " + saved.title })).toHaveAttribute("aria-pressed", "true");
    } else {
      await expect(page.getByRole("heading", { name: first[1].title })).toBeVisible();
    }
  });
}
