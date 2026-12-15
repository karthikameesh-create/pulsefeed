import { first } from "./fixtures/content";
import { test, expect } from "./support/test";

test("For You resolves the intercepted feed with one card per item", async ({ page, api }) => {
  const response = await page.goto("/");
  expect(response?.ok()).toBe(true);
  await expect(page.getByRole("heading", { name: "Your daily pulse." })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Dashboard" })).toBeVisible();
  const feed = page.getByRole("region", { name: "Personalized feed" });
  await expect(feed.getByRole("status").filter({ hasText: "6 items" })).toBeVisible();
  await expect(feed.getByRole("article")).toHaveCount(first.length);
  for (const item of first) {
    await expect(feed.getByRole("heading", { name: item.title, exact: true })).toBeVisible();
  }
  expect(api.requests).toEqual([{ path: "/api/feed", query: { type: "all", category: "technology" } }]);
});

test("News, Movies and Social request their own items and All restores the mix", async ({ page, api }) => {
  await page.goto("/");
  const cards = page.getByRole("region", { name: "Feed items" });
  await expect(cards.getByRole("article")).toHaveCount(first.length);
  const filters = page.getByRole("group", { name: "Filter by content type" });
  for (const [label, type] of [["News", "news"], ["Movies", "movie"], ["Social", "social"], ["All content", "all"]]) {
    const button = filters.getByRole("button", { name: label, exact: true });
    await button.click();
    await expect(button).toHaveAttribute("aria-pressed", "true");
    const expected = first.filter(item => type === "all" || item.type === type);
    await expect(cards.getByRole("article")).toHaveCount(expected.length);
    for (const item of expected) {
      await expect(cards.getByRole("heading", { name: item.title })).toBeVisible();
    }
    // RTK Query can reuse the original All page.
    const types = api.requests.filter(r => r.path === "/api/feed").map(r => r.query.type);
    if (type !== "all") expect(types.at(-1)).toBe(type);
    else expect(types[0]).toBe("all");
  }
});

test("Dashboard links visit Trending, empty Favorites, Settings and For You", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { name: first[0].title })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Dashboard" });
  async function visit(name: string, path: string, heading = name) {
    const link = nav.getByRole("link", { name, exact: true });
    await link.click();
    await expect(page).toHaveURL(path);
    await expect(link).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText(heading);
  }
  await visit("Trending", "/trending");
  for (const [index, name] of ["Recent headlines", "Trending movies this week", "High-engagement discussions"].entries()) {
    const section = page.getByRole("region", { name });
    await expect(section.getByRole("heading", { name: first[index].title })).toBeVisible();
  }
  await visit("Favorites 0 saved", "/favorites", "Favorites");
  await expect(page.getByRole("heading", { name: "No favorites yet" })).toBeVisible();
  await visit("Settings", "/settings");
  await expect(page.getByRole("combobox", { name: "Preferred headline category" })).toBeEnabled();
  await expect(page.getByRole("button", { name: "Reset defaults" })).toBeEnabled();
  await visit("For You", "/", "Your daily pulse.");
  await expect(page.getByRole("heading", { name: first[0].title })).toBeVisible();
});

test("Mobile drawer navigates and closes without horizontal overflow", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  const overflow = () => page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: first[0].title })).toBeVisible();
  await expect(page.getByRole("navigation", { name: "Dashboard" })).toBeHidden();
  expect(await overflow()).toBeLessThanOrEqual(0);
  const trigger = page.getByRole("button", { name: "Open navigation" });
  await trigger.click();
  const menu = page.getByRole("dialog", { name: "Navigation menu" });
  await expect(menu).toBeVisible();
  await menu.getByRole("link", { name: "Settings" }).click();
  await expect(menu).toBeHidden();
  await expect(trigger).toHaveAttribute("aria-expanded", "false");
  await expect(page).toHaveURL("/settings");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  expect(await overflow()).toBeLessThanOrEqual(0);
});
