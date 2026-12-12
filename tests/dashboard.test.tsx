// @vitest-environment jsdom
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DashboardLayout from "@/app/(dashboard)/layout";
import FavoritesPage from "@/app/(dashboard)/favorites/page";
import FeedPage from "@/app/(dashboard)/page";
import SettingsPage from "@/app/(dashboard)/settings/page";
import TrendingPage from "@/app/(dashboard)/trending/page";
import { ContentImage } from "@/components/content/content-image";
import { ContentError } from "@/components/content/content-states";
import { MobileNavigation } from "@/components/dashboard/mobile-navigation";
import { sampleFeed, sampleTrending } from "@/features/feed/fixtures";
import { StoreProvider } from "@/store/store-provider";

const { usePathname } = vi.hoisted(() => ({ usePathname: vi.fn(() => "/") }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/navigation")>(),
  usePathname,
}));

beforeEach(() => {
  usePathname.mockReturnValue("/");
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

it("has 15 unique feed IDs and five items of each content type", () => {
  expect(sampleFeed).toHaveLength(15);
  expect(new Set(sampleFeed.map(({ id }) => id)).size).toBe(15);
  for (const type of ["news", "movie", "social"] as const) {
    expect(sampleFeed.filter((item) => item.type === type)).toHaveLength(5);
  }
});

it("selects six distinct Trending items from the feed", () => {
  expect(sampleTrending).toHaveLength(6);
  expect(new Set(sampleTrending.map(({ id }) => id)).size).toBe(6);
  for (const item of sampleTrending) expect(sampleFeed).toContain(item);
});

it("renders the feed heading, landmarks, skip link and unavailable search", () => {
  render(<DashboardLayout><FeedPage /></DashboardLayout>);

  const main = screen.getByRole("main");
  const banner = screen.getByRole("banner");
  expect(within(main).getByRole("heading", { level: 1, name: "Your daily pulse." })).toBeVisible();
  expect(within(main).getByText("Sample content")).toBeVisible();
  expect(within(banner).getByRole("searchbox", { name: "Search feed" })).toBeDisabled();
  expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main-content");
  expect(main).toHaveAttribute("id", "main-content");
});

it("renders working route destinations and identifies the current page", () => {
  usePathname.mockReturnValue("/trending");
  render(<DashboardLayout><TrendingPage /></DashboardLayout>);
  const nav = within(screen.getByRole("navigation", { name: "Dashboard" }));

  for (const [label, href] of [
    ["For You", "/"],
    ["Trending", "/trending"],
    ["Favorites", "/favorites"],
    ["Settings", "/settings"],
  ]) {
    expect(nav.getByRole("link", { name: label })).toHaveAttribute("href", href);
  }
  expect(nav.getByRole("link", { name: "Trending" })).toHaveAttribute("aria-current", "page");
  expect(nav.getByRole("link", { name: "For You" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("heading", { level: 1, name: "Trending" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Editor’s selection" })).toBeVisible();
  expect(screen.getAllByRole("article")).toHaveLength(sampleTrending.length);
});

it("filters all three content types and restores the full feed with the keyboard", async () => {
  const user = userEvent.setup();
  render(<FeedPage />);

  expect(screen.getAllByRole("article")).toHaveLength(sampleFeed.length);
  for (const [label, type, title] of [
    ["News", "news", "The quiet comeback of the night train"],
    ["Movies", "movie", "After the Tide"],
    ["Social", "social", "Mira Chen"],
  ]) {
    const filter = screen.getByRole("button", { name: label });
    await user.click(filter);
    expect(filter).toHaveAttribute("aria-pressed", "true");
    expect(screen.getAllByRole("article")).toHaveLength(sampleFeed.filter((item) => item.type === type).length);
    expect(screen.getByRole("heading", { name: title })).toBeVisible();
  }

  expect(screen.queryByRole("heading", { name: "After the Tide" })).not.toBeInTheDocument();
  const all = screen.getByRole("button", { name: "All content" });
  all.focus();
  await user.keyboard("{Enter}");
  expect(all).toHaveAttribute("aria-pressed", "true");
  expect(screen.getAllByRole("article")).toHaveLength(sampleFeed.length);
});

it("shows news sources, movie ratings and social identities in their respective cards", () => {
  render(<FeedPage />);
  const articles = screen.getAllByRole("article");
  const news = articles.find((article) => within(article).queryByText("Transit Notebook"));
  const movie = articles.find((article) => within(article).queryByRole("heading", { name: "After the Tide" }));
  const social = articles.find((article) => within(article).queryByRole("heading", { name: "Mira Chen" }));

  expect(news).toHaveTextContent("May 18, 2026");
  expect(news).toHaveTextContent("Transport");
  expect(movie).toHaveTextContent("2025");
  expect(movie).toHaveTextContent("8.1 out of 10");
  expect(movie).toHaveTextContent("Drama");
  expect(social).toHaveTextContent("@mirafieldnotes");
  expect(social).toHaveTextContent("Field notes");
});

it("explains future saving and links back to the feed", () => {
  render(<FavoritesPage />);

  expect(screen.getByRole("heading", { level: 1, name: "Favorites" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "Saving is coming soon" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Back to your feed" })).toHaveAttribute("href", "/");
});

it("shows the Redux theme preference without editable settings", () => {
  render(<StoreProvider><SettingsPage /></StoreProvider>);

  expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  expect(screen.getByText("Current theme preference")).toBeVisible();
  expect(screen.getByText("Dark")).toBeVisible();
  expect(screen.queryByRole("button")).not.toBeInTheDocument();
});

it("uses decorative fallback artwork for absent and failed images", () => {
  const { container, rerender } = render(<ContentImage kind="movie" sizes="100px" />);
  expect(container.querySelector(".image-fallback")).toHaveAttribute("aria-hidden", "true");

  rerender(<ContentImage src="/art/after-the-tide.svg" kind="movie" sizes="100px" />);
  const image = container.querySelector("img");
  expect(image).toHaveAttribute("alt", "");
  if (!image) throw new Error("Expected an image before simulating failure");
  fireEvent.error(image);
  expect(container.querySelector("img")).toBeNull();
  expect(container.querySelector(".image-fallback")).toBeInTheDocument();
});

it("runs the supplied retry action", async () => {
  const user = userEvent.setup();
  const retry = vi.fn();
  render(<ContentError description="Try loading the feed again." onRetry={retry} />);

  expect(screen.getByRole("alert")).toHaveTextContent("Content couldn’t load");
  await user.click(screen.getByRole("button", { name: "Try again" }));
  expect(retry).toHaveBeenCalledOnce();
});

function stubMobileDialog() {
  const dialog = document.querySelector("dialog");
  if (!dialog) throw new Error("Expected the mobile dialog");

  // jsdom has no native modal or Escape handling. Stub only the dialog API.
  Object.defineProperties(dialog, {
    showModal: { value: () => dialog.setAttribute("open", "") },
    close: { value: () => {
      dialog.removeAttribute("open");
      dialog.dispatchEvent(new Event("close"));
    } },
  });
  return dialog;
}

it("closes the drawer and focuses the active desktop link at the breakpoint", async () => {
  const user = userEvent.setup();
  usePathname.mockReturnValue("/trending");
  const desktop = Object.assign(new EventTarget(), { matches: false });
  vi.stubGlobal("matchMedia", vi.fn(() => desktop));
  render(<DashboardLayout><TrendingPage /></DashboardLayout>);
  const dialog = stubMobileDialog();
  const trigger = screen.getByRole("button", { name: "Open navigation" });
  const sidebar = screen.getByRole("complementary", { name: "Workspace sidebar" });
  const activeLink = within(sidebar).getByRole("link", { name: "Trending" });

  await user.click(trigger);
  expect(dialog).toHaveAttribute("open");
  const focusTrigger = vi.spyOn(trigger, "focus");
  desktop.matches = true;
  act(() => {
    desktop.dispatchEvent(Object.assign(new Event("change"), { matches: true }));
  });

  expect(dialog).not.toHaveAttribute("open");
  expect(trigger).toHaveAttribute("aria-expanded", "false");
  expect(focusTrigger).not.toHaveBeenCalled();
  expect(activeLink).toHaveFocus();
});

it("opens the mobile drawer, restores focus on dismissal, and closes after selecting a route", async () => {
  const user = userEvent.setup();
  render(<MobileNavigation />);
  const trigger = screen.getByRole("button", { name: "Open navigation" });
  stubMobileDialog();

  await user.click(trigger);
  const menu = screen.getByRole("dialog", { name: "Navigation menu" });
  const close = within(menu).getByRole("button", { name: "Close navigation" });
  expect(trigger).toHaveAttribute("aria-expanded", "true");
  expect(close).toHaveFocus();

  await user.click(close);
  expect(trigger).toHaveFocus();
  expect(trigger).toHaveAttribute("aria-expanded", "false");

  await user.click(trigger);
  fireEvent(menu, new Event("cancel", { cancelable: true }));
  expect(menu).not.toHaveAttribute("open");
  expect(trigger).toHaveFocus();

  await user.click(trigger);
  const settings = within(menu).getByRole("link", { name: "Settings" });
  settings.addEventListener("click", (event) => event.preventDefault());
  await user.click(settings);
  expect(menu).not.toHaveAttribute("open");
  expect(trigger).toHaveFocus();
});
