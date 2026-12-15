import { first } from "./fixtures/content";
import { button, titles } from "./support/dashboard";
import { test, expect } from "./support/test";

test("debounce submits only the normalized final input", async ({ page, api }) => {
  await page.clock.install();
  await page.goto("/");
  await expect(titles(page)).toHaveCount(6);
  await page.clock.pauseAt(new Date(await page.evaluate(() => Date.now()) + 10000));
  const input = page.getByRole("searchbox");
  await input.fill("Har");
  await page.clock.runFor(200);
  await input.fill("Harbor");
  await page.clock.runFor(200);
  await input.fill("  Harbor   Clock  ");
  await page.clock.runFor(399);
  expect(api.requests.filter(r => r.path === "/api/search")).toEqual([]);
  await page.clock.runFor(1);
  // Let RTK Query publish the asynchronous response on the next animation frame.
  await page.clock.resume();
  await expect(titles(page)).toHaveText([first[1].title]);
  expect(api.requests.filter(r => r.path === "/api/search")).toEqual([
    { path: "/api/search", query: { type: "all", q: "Harbor Clock" } },
  ]);
});

test("all-source results narrow to Movies even after a late News response", async ({ page, api }) => {
  await page.goto("/");
  await expect(titles(page)).toHaveCount(6);
  const input = page.getByRole("searchbox");
  await input.fill("Harbor");
  await input.press("Enter");
  await expect(titles(page)).toHaveText(first.slice(0, 3).map(item => item.title));
  const gate = Promise.withResolvers<void>();
  api.gates["/api/search"] = gate.promise;
  const late = page.waitForResponse(r => r.url().includes("/api/search?") && r.url().includes("type=news"));
  try {
    await button(page, "News").click();
    await expect.poll(() => api.requests.at(-1)?.query.type).toBe("news");
    delete api.gates["/api/search"];
    await button(page, "Movies").click();
    await expect(titles(page)).toHaveText([first[1].title]);
  } finally {
    gate.resolve();
  }
  await (await late).finished();
  await page.evaluate(() => new Promise<void>(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))));
  await expect(button(page, "Movies")).toHaveAttribute("aria-pressed", "true");
  await expect(titles(page)).toHaveText([first[1].title]);
  expect(api.requests.filter(r => r.path === "/api/search").map(r => r.query)).toEqual(
    ["all", "news", "movie"].map(type => ({ q: "Harbor", type })));
});

test("Enter from Settings opens empty results and clearing or Escape restores browsing", async ({ page }) => {
  await page.goto("/settings");
  await expect(button(page, "Reset defaults")).toBeEnabled();
  const input = page.getByRole("searchbox");
  await input.fill("unmatched");
  await input.press("Enter");
  await expect(page).toHaveURL("/");
  await expect(page.getByRole("heading", { name: "No results found" })).toBeVisible();
  await button(page, "Clear search").click();
  await expect(input).toBeFocused();
  await expect(titles(page)).toHaveCount(6);
  await button(page, "Social").click();
  const social = [first[2].title, first[5].title];
  await expect(titles(page)).toHaveText(social);
  await input.fill("Orbit");
  await input.press("Enter");
  await expect(titles(page)).toHaveText([first[4].title]);
  await input.press("Escape");
  await expect(input).toHaveValue("");
  await expect(button(page, "Social")).toHaveAttribute("aria-pressed", "true");
  await expect(titles(page)).toHaveText(social);
});
