import { first } from "./fixtures/content";
import { bookmark, button, customize, grid, link, recommended, titles } from "./support/dashboard";
import { test, expect } from "./support/test";

test("Settings locks the last source and scopes personalization to All", async ({ page, api }) => {
  await page.goto("/settings");
  const movies = page.getByRole("checkbox", { name: "Movies" });
  const news = page.getByRole("checkbox", { name: "News" });
  const social = page.getByRole("checkbox", { name: "Social" });
  await movies.uncheck();
  await social.uncheck();
  await expect(news).toBeChecked();
  await expect(news).toBeDisabled();
  await social.check();
  await expect(news).toBeEnabled();
  for (const label of ["Business and Startups", "Career and Education", "Movies and Entertainment",
    "Programming and Development", "Lifestyle and Design", "Science and Innovation"]) {
    await button(page, label).click();
  }
  await button(page, "Science and Innovation").click();
  await page.getByRole("combobox").selectOption("science");
  await link(page, "For You").click();
  await expect(titles(page)).toHaveText(first.filter(i => i.type !== "movie").map(i => i.title));
  expect(api.requests).toEqual([{ path: "/api/feed", query: {
    type: "all", category: "science", sources: "news,social", interests: "technology,science",
  } }]);
  await button(page, "Movies").click();
  await expect(titles(page)).toHaveText([first[1].title, first[4].title]);
  expect(api.requests.at(-1)?.query).toEqual({ type: "movie", category: "technology" });
  await button(page, "News").click();
  await expect(titles(page)).toHaveText([first[0].title, first[3].title]);
  expect(api.requests.at(-1)?.query).toEqual({ type: "news", category: "science" });
});

test("reset defaults preserves bookmarks and the saved default view order", async ({ page, api }) => {
  await page.goto("/");
  await customize(page);
  await bookmark(page, 1).click();
  const [a, b, ...rest] = recommended;
  await button(page, "Move later: " + a).press("Enter");
  await link(page, "Settings").click();
  await page.getByRole("checkbox", { name: "Movies" }).uncheck();
  await button(page, "Technology and AI").click();
  await page.getByRole("radio", { name: "Light" }).check();
  await page.getByRole("combobox").selectOption("science");
  await button(page, "Reset defaults").click();
  await expect(page.getByRole("checkbox", { checked: true })).toHaveCount(3);
  await expect(page.getByText("7 of 7 selected")).toBeVisible();
  await expect(page.getByRole("combobox")).toHaveValue("technology");
  await expect(page.getByRole("radio", { name: "Dark" })).toBeChecked();
  await page.goto("/");
  await expect(grid(page).getByRole("heading")).toHaveText([b, a, ...rest]);
  await expect(bookmark(page, 1)).toHaveAttribute("aria-pressed", "true");
  expect(api.requests).toHaveLength(2);
  expect(api.requests[1].query).toEqual({ type: "all", category: "technology" });
});
