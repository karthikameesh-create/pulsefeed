import { first, second } from "./fixtures/content";
import { bookmark, button, customize, grid, recommended, titles } from "./support/dashboard";
import { test, expect } from "./support/test";

const [a, b, ...rest] = recommended;

test("native handle drop keeps featured news pinned and bookmark attached across reload", async ({ page, api }) => {
  await page.goto("/");
  await customize(page);
  const cards = grid(page).getByRole("heading");
  await expect(cards).toHaveText(recommended);
  await bookmark(page, 1).click();
  const handles = grid(page).getByTitle("Drag to reorder");
  await handles.first().dragTo(handles.nth(1));
  await expect(cards).toHaveText([b, a, ...rest]);
  await expect(titles(page)).toHaveText([first[0].title, b, a, ...rest]);
  await expect(bookmark(page, 1)).toHaveAttribute("aria-pressed", "true");
  await expect(bookmark(page, 2)).toHaveAttribute("aria-pressed", "false");
  expect(api.requests).toHaveLength(1);
  await page.reload();
  await expect(cards).toHaveText([b, a, ...rest]);
  await expect(bookmark(page, 1)).toHaveAttribute("aria-pressed", "true");
});

test("keyboard moves respect boundaries and both reset paths restore focus", async ({ page }) => {
  await page.goto("/");
  await customize(page);
  const cards = grid(page).getByRole("heading");
  const earlier = button(page, "Move earlier: " + a);
  const later = button(page, "Move later: " + a);
  await expect(earlier).toBeDisabled();
  await expect(button(page, "Move later: " + rest.at(-1))).toBeDisabled();
  await later.press("Enter");
  await expect(cards).toHaveText([b, a, ...rest]);
  await expect(later).toBeFocused();
  await expect(page.getByText(a + " moved to position 2 of 5.")).toHaveAttribute("aria-live", "polite");
  await earlier.press("Space");
  await expect(cards).toHaveText(recommended);
  await expect(later).toBeFocused();
  for (const editing of [true, false]) {
    await later.press("Enter");
    await expect(cards).toHaveText([b, a, ...rest]);
    if (!editing) await button(page, "Done").press("Enter");
    await button(page, "Reset order").press("Enter");
    await expect(button(page, editing ? "Done" : "Customize order")).toBeFocused();
    await expect(cards).toHaveText(recommended);
  }
});

test("editing a partial restore preserves unavailable slots through another reload and reset", async ({ page }) => {
  await page.goto("/");
  const cards = grid(page).getByRole("heading");
  const [x, y, ...tail] = second.map(item => item.title);
  async function loadBoth() {
    await customize(page);
    await button(page, "Load more").press("Enter");
    await expect(cards).toHaveCount(11);
  }
  await loadBoth();
  await expect(cards).toHaveText([...recommended, x, y, ...tail]);
  // Put Y first and X between A and B so appending missing IDs cannot pass.
  for (const [title, moves] of [[y, 6], [x, 4]] as const) {
    for (let i = 0; i < moves; i++) await button(page, "Move earlier: " + title).press("Enter");
  }
  await expect(cards).toHaveText([y, a, x, b, ...rest, ...tail]);
  await button(page, "Done").click();
  await page.reload();
  await expect(cards).toHaveText(recommended);
  await customize(page);
  await button(page, "Move later: " + a).press("Enter");
  await expect(cards).toHaveText([b, a, ...rest]);
  await button(page, "Load more").press("Enter");
  const merged = [y, b, x, a, ...rest, ...tail];
  await expect(cards).toHaveText(merged);
  await page.reload();
  await loadBoth();
  await expect(cards).toHaveText(merged);
  await button(page, "Reset order").press("Enter");
  await expect(cards).toHaveText([...recommended, x, y, ...tail]);
  await page.reload();
  await loadBoth();
  await expect(cards).toHaveText([...recommended, x, y, ...tail]);
  await expect(button(page, "Reset order")).toHaveCount(0);
});
