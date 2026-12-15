import { bookmark, button, customize, grid, link, recommended, titles } from "./support/dashboard";
import { test, expect } from "./support/test";

test("explicit themes and persisted System follow the right scheme without feed invalidation", async ({ page, api }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await expect(titles(page)).toHaveCount(6);
  await link(page, "Settings").click();
  const theme = (name: string) => page.getByRole("radio", { name });
  const root = page.locator("html");
  await theme("Light").check();
  await expect(root).toHaveAttribute("data-theme", "light");
  await theme("Dark").check();
  await expect(root).toHaveAttribute("data-theme", "dark");
  await theme("System").check();
  await expect(root).toHaveAttribute("data-theme", "light");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(root).toHaveAttribute("data-theme", "dark");
  await link(page, "For You").click();
  await expect(titles(page)).toHaveCount(6);
  expect(api.requests).toHaveLength(1);
  await link(page, "Settings").click();
  await expect(theme("System")).toBeChecked();
  await page.reload();
  await expect(theme("System")).toBeChecked();
  await page.emulateMedia({ colorScheme: "light" });
  await expect(root).toHaveAttribute("data-theme", "light");
});

for (const widths of [[320, 390], [768, 1440]]) {
  test(`reduced-motion keyboard customization across ${widths.join(" and ")}px`, async ({ page }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: widths[0], height: 844 });
    await page.goto("/");
    await customize(page);
    const [a, b, ...rest] = recommended;
    for (const width of widths) {
      await page.setViewportSize({ width, height: 844 });
      if (width < 1024) await button(page, "Open navigation").click();
      await expect(link(page, "Settings")).toBeVisible();
      if (width < 1024) await button(page, "Close navigation").click();
      await expect(page.getByRole("searchbox")).toBeVisible();
      await expect(bookmark(page, 1)).toBeEnabled();
      await expect(page.getByRole("article").first()).toHaveCSS("animation-name", "none");
      const later = button(page, "Move later: " + a);
      await later.press("Enter");
      await expect(later).toBeFocused();
      await expect(grid(page).getByRole("heading")).toHaveText([b, a, ...rest]);
      expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(0);
      await button(page, "Reset order").press("Enter");
      await expect(grid(page).getByRole("heading")).toHaveText(recommended);
    }
  });
}
