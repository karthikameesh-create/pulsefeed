import type { Page } from "@playwright/test";
import { first } from "../fixtures/content";
import { expect } from "./test";

export const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
export const link = (page: Page, name: string) =>
  page.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name, exact: true });
export const bookmark = (page: Page, index: number) => button(page, "Bookmark " + first[index].title);
export const titles = (page: Page) => page.getByRole("heading", { level: 3 });
export const grid = (page: Page) => page.getByRole("list", { name: "Feed cards" });
export const recommended = first.slice(1).map(item => item.title);

export async function customize(page: Page) {
  await button(page, "Customize order").click();
  await expect(button(page, "Done")).toBeVisible();
}
