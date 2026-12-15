import { storageKey } from "@/features/persistence/storage";
import { first } from "./fixtures/content";
import { bookmark, button, link, titles } from "./support/dashboard";
import { test, expect } from "./support/test";

test("feed and Trending bookmarks persist, filter and recover focus on removal", async ({ page, api }) => {
  await page.goto("/");
  await bookmark(page, 0).click();
  await expect(bookmark(page, 0)).toHaveAttribute("aria-pressed", "true");
  await expect(link(page, "Favorites 1 saved")).toBeVisible();
  await link(page, "Trending").click();
  await expect(page).toHaveURL("/trending");
  await bookmark(page, 1).click();
  await expect(bookmark(page, 1)).toHaveAttribute("aria-pressed", "true");
  await link(page, "Favorites 2 saved").click();
  const saved = [first[1].title, first[0].title];
  await expect(titles(page)).toHaveText(saved);
  await button(page, "Movies").click();
  await expect(titles(page)).toHaveText(saved.slice(0, 1));
  await page.reload();
  await expect(titles(page)).toHaveText(saved);
  await bookmark(page, 1).press("Space");
  await expect(page.getByRole("heading", { name: "Saved items" })).toBeFocused();
  await expect(link(page, "Favorites 1 saved")).toBeVisible();
  await page.reload();
  await expect(titles(page)).toHaveText([first[0].title]);
  expect(api.requests.map(r => r.path)).toEqual(["/api/feed", "/api/trending"]);
});

test("a 16385-character movie cannot poison saved bookmarks or theme", async ({ page, api }) => {
  api.scenarios["/api/feed"] = "oversized";
  await page.goto("/");
  await bookmark(page, 0).click();
  await bookmark(page, 1).click();
  await expect(page.getByRole("alert").filter({ hasText: "too large or unsupported" })).toBeVisible();
  await expect(bookmark(page, 1)).toHaveAttribute("aria-pressed", "false");
  await expect(bookmark(page, 0)).toHaveAttribute("aria-pressed", "true");
  await link(page, "Settings").click();
  await page.getByRole("radio", { name: "Light" }).check();
  await link(page, "Favorites 1 saved").click();
  await expect(page).toHaveURL("/favorites");
  await page.reload();
  await expect(titles(page)).toHaveText([first[0].title]);
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
});

test("malformed storage falls back to defaults and accepts a fresh save", async ({ page, api }) => {
  await page.goto("/settings");
  await expect(button(page, "Reset defaults")).toBeEnabled();
  await page.evaluate(key => localStorage.setItem(key, "{"), storageKey);
  await page.goto("/");
  await expect(titles(page)).toHaveCount(6);
  expect(api.requests[0].query).toEqual({ type: "all", category: "technology" });
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await link(page, "Settings").click();
  await page.getByRole("combobox").selectOption("science");
  await page.reload();
  await expect(page.getByRole("combobox")).toHaveValue("science");
});

test("future storage stays intact while theme edits work in memory", async ({ page }) => {
  await page.goto("/settings");
  const raw = JSON.stringify({ version: 99, future: true });
  await page.evaluate(({ key, raw }) => localStorage.setItem(key, raw), { key: storageKey, raw });
  await page.reload();
  await expect(page.getByText(/Browser saving is unavailable/)).toBeVisible();
  await page.getByRole("radio", { name: "Light" }).check();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "light");
  await page.reload();
  await expect(page.getByText(/Browser saving is unavailable/)).toBeVisible();
  expect(await page.evaluate(key => localStorage.getItem(key), storageKey)).toBe(raw);
});
