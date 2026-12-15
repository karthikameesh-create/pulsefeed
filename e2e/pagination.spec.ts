import { first, second } from "./fixtures/content";
import { cursorFor } from "./fixtures/responses";
import { button, customize, titles } from "./support/dashboard";
import { test, expect } from "./support/test";

const initial = first.map(item => item.title);
const all = [...initial, ...second.map(item => item.title)];
const query = { type: "all", category: "technology" };
const start = { path: "/api/feed", query };
const next = { path: start.path, query: {
  ...query, cursor: cursorFor(new URL("http://localhost/api/feed?type=all&category=technology")),
} };

test("customizing pauses scrolling and terminal manual load focuses count", async ({ page, api }) => {
  await page.goto("/");
  await customize(page);
  const more = button(page, "Load more");
  await more.focus();
  await expect(more).toBeInViewport();
  await expect(titles(page)).toHaveText(initial);
  expect(api.requests).toEqual([start]);
  await page.keyboard.press("Enter");
  await expect(page.getByRole("status").filter({ hasText: "12 items" })).toBeFocused();
  await expect(titles(page)).toHaveText(all);
  await expect(more).toHaveCount(0);
  await page.keyboard.press("End");
  expect(api.requests).toEqual([start, next]);
});

test("wheel scrolling loads once without moving focus", async ({ page, api }) => {
  await page.setViewportSize({ width: 1300, height: 650 });
  await page.goto("/");
  await expect(titles(page)).toHaveText(initial);
  const input = page.getByRole("searchbox");
  await input.focus();
  await expect(button(page, "Load more")).not.toBeInViewport();
  await page.mouse.wheel(0, 5000);
  await expect(titles(page)).toHaveText(all);
  await expect(input).toBeFocused();
  await expect(button(page, "Load more")).toHaveCount(0);
  await page.mouse.wheel(0, 5000);
  await expect(titles(page).last()).toBeInViewport();
  expect(api.requests).toEqual([start, next]);
});

test("failed continuation retains cards and focus for same-cursor retry", async ({ page, api }) => {
  api.scenarios["/api/feed"] = "failedContinuation";
  await page.goto("/");
  await customize(page);
  await button(page, "Load more").press("Space");
  const retry = button(page, "Retry loading more");
  await expect(retry).toBeFocused();
  await expect(page.getByText(/Couldn’t load more/)).toBeVisible();
  await expect(titles(page)).toHaveText(initial);
  api.scenarios["/api/feed"] = "success";
  await page.keyboard.press("Enter");
  await expect(page.getByText("12 items")).toBeFocused();
  await expect(titles(page)).toHaveText(all);
  await expect(page.getByRole("button", { name: /more/i })).toHaveCount(0);
  expect(api.requests).toEqual([start, next, next]);
});

test("moving focus during pending manual load cancels terminal transfer", async ({ page, api }) => {
  await page.goto("/");
  await customize(page);
  const gate = Promise.withResolvers<void>();
  api.gates["/api/feed"] = gate.promise;
  try {
    await button(page, "Load more").press("Enter");
    await expect(button(page, "Loading more…")).toBeFocused();
    await page.keyboard.press("Enter");
    await page.getByRole("searchbox").focus();
  } finally {
    gate.resolve();
  }
  await expect(titles(page)).toHaveText(all);
  await expect(page.getByRole("searchbox")).toBeFocused();
  expect(api.requests).toEqual([start, next]);
});

test("partial feed retries TMDB and deduplicates overlap on recovery", async ({ page, api }) => {
  api.scenarios["/api/feed"] = "partial";
  await page.goto("/");
  const available = first.filter(item => item.type !== "movie");
  await expect(titles(page)).toHaveText(available.map(item => item.title));
  const warning = page.getByRole("alert").filter({ hasText: "Temporarily unavailable — Movies (TMDB)" });
  await expect(warning).toBeVisible();
  api.scenarios["/api/feed"] = "recovered";
  await button(page, "Load more and retry sources").click();
  const recovered = [...available, ...first.filter(item => item.type === "movie"),
    ...second.filter(item => item.type !== "movie")];
  await expect(titles(page)).toHaveText(recovered.map(item => item.title));
  await expect(warning).toHaveCount(0);
  expect(api.requests).toEqual([start, next]);
});

test("disabled news leaves other sources pageable without a news retry", async ({ page, api }) => {
  api.scenarios["/api/feed"] = "disabled";
  await page.goto("/");
  await customize(page);
  const notice = page.getByText("News is unavailable in the current configuration.");
  await expect(notice).toBeVisible();
  await button(page, "Load more").press("Enter");
  await expect(titles(page)).toHaveText([...first, ...second].filter(i => i.type !== "news").map(i => i.title));
  await expect(notice).toBeVisible();
  expect(api.requests).toEqual([start, next]);
  await button(page, "News").click();
  await expect(page.getByRole("article")).toHaveCount(0);
  await expect(notice).toBeVisible();
  await expect(page.getByRole("button", { name: /retry|try again/i })).toHaveCount(0);
});

test("all-provider outage retries the initial feed", async ({ page, api }) => {
  api.scenarios["/api/feed"] = "failure";
  await page.goto("/");
  await expect(page.getByText(/Temporarily unavailable — News, Movies.*Social/)).toBeVisible();
  await expect(page.getByRole("article")).toHaveCount(0);
  api.scenarios["/api/feed"] = "success";
  await button(page, "Try again").click();
  await expect(titles(page)).toHaveText(initial);
  await expect(button(page, "Try again")).toHaveCount(0);
  expect(api.requests).toEqual([start, start]);
});
