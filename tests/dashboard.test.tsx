// @vitest-environment jsdom
import { renderToString } from "react-dom/server";
import { Navigation } from "@/components/dashboard/navigation";
import { orderKey } from "@/features/ordering/ordering-slice";
import { Interests } from "@/features/preferences/settings-controls";
import { StrictMode, Suspense, useContext, useLayoutEffect } from "react";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import DashboardLayout from "@/app/(dashboard)/layout";
import FavoritesPage from "@/app/(dashboard)/favorites/page";
import FeedPage from "@/app/(dashboard)/page";
import SettingsPage from "@/app/(dashboard)/settings/page";
import { addFavorite } from "@/features/favorites/favorites-slice";
import TrendingPage from "@/app/(dashboard)/trending/page";
import { ContentCard } from "@/components/content/content-card";
import { ContentImage } from "@/components/content/content-image";
import { ContentError } from "@/components/content/content-states";
import { MobileNavigation } from "@/components/dashboard/mobile-navigation";
import { sampleFeed, sampleTrending } from "@/features/feed/fixtures";
import { Provider, ReactReduxContext } from "react-redux";
import { contentApi } from "@/services/content-api";
import { makeStore } from "@/store/store";
import { ThemePreference } from "@/features/preferences/theme-preference";
import { setPreferredNewsCategory, setTheme, toggleContentType, toggleInterest } from "@/features/preferences/preferences-slice";
import { submitSearch } from "@/features/search/search-state";
import { storageKey } from "@/features/persistence/storage";
import { StoreProvider } from "@/store/store-provider";

const { usePathname, push } = vi.hoisted(() => ({ push: vi.fn(), usePathname: vi.fn(() => "/") }));
vi.mock("next/navigation", async (importOriginal) => ({
  ...await importOriginal<typeof import("next/navigation")>(),
  usePathname, useRouter: () => ({ push }),
}));

const api = vi.fn<(request: Request) => Promise<Response>>();
const providers = {
  newsapi: { status: "success" }, tmdb: { status: "success" }, social: { status: "success" },
};
function page(items: readonly unknown[], nextCursor: string | null = null, overrides = {}) {
  return Response.json({ status: "success", items, providers, newsMode: "newsapi",
    hasMore: !!nextCursor, nextCursor, ...overrides });
}

function trending(overrides = {}) {
  const section = (type: string) => ({ status: "success", items: sampleTrending.filter(item => item.type === type) });
  return Response.json({ status: Object.keys(overrides).length ? "partial" : "success", sections: {
    newsapi: section("news"), tmdb: section("movie"), social: section("social"), ...overrides,
  } });
}

function failed(disabled = false) {
  return Response.json({
    status: "error", error: "unavailable", hasMore: false, nextCursor: null,
    newsMode: disabled ? "disabled" : "newsapi",
    providers: {
      newsapi: { status: "failed", error: disabled ? "disabled" : "network" },
      tmdb: { status: "excluded" }, social: { status: "excluded" },
    },
    detail: "private upstream body",
  }, { status: 503 });
}

function renderFeed() {
  return render(<StoreProvider><FeedPage /></StoreProvider>);
}

beforeEach(() => {
  // Node Request needs an absolute URL where browsers resolve against the document.
  vi.stubGlobal("Request", class extends Request {
    constructor(input: RequestInfo | URL, init?: RequestInit) {
      super(typeof input === "string" ? new URL(input, location.href) : input, init);
    }
  });
  api.mockReset().mockImplementation(async request => {
    if (new URL(request.url).pathname === "/api/trending") return trending();
    const type = new URL(request.url).searchParams.get("type");
    return page(sampleFeed.filter(item => type === "all" || item.type === type));
  });
  vi.stubGlobal("fetch", api);
  usePathname.mockReturnValue("/");
  vi.stubGlobal("matchMedia", vi.fn(() => ({
    matches: false,
    addEventListener: vi.fn(),
    removeEventListener: vi.fn(),
  })));
});

afterEach(() => {
  cleanup();
  localStorage.removeItem(storageKey);
  delete document.documentElement.dataset.theme;
  vi.restoreAllMocks();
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

it("renders the feed heading, landmarks, skip link and enabled search", () => {
  render(<StoreProvider><DashboardLayout><FeedPage /></DashboardLayout></StoreProvider>);

  const main = screen.getByRole("main");
  const banner = screen.getByRole("banner");
  expect(within(main).getByRole("heading", { level: 1, name: "Your daily pulse." })).toBeVisible();
  expect(within(main).queryByText("Sample content")).not.toBeInTheDocument();
  expect(within(banner).getByRole("searchbox", { name: "Search feed" })).toBeEnabled();
  expect(screen.getByRole("link", { name: "Skip to content" })).toHaveAttribute("href", "#main-content");
  expect(main).toHaveAttribute("id", "main-content");
});

it("renders working route destinations and identifies the current page", async () => {
  usePathname.mockReturnValue("/trending");
  render(<StoreProvider><DashboardLayout><TrendingPage /></DashboardLayout></StoreProvider>);
  expect(screen.getByRole("status")).toHaveTextContent("Loading Trending");
  await screen.findByText(sampleTrending[0].title);
  expect(screen.queryByText("Sample content")).toBeNull();
  const nav = within(screen.getByRole("navigation", { name: "Dashboard" }));

  for (const [label, href] of [
    ["For You", "/"],
    ["Trending", "/trending"],
    ["Favorites 0 saved", "/favorites"],
    ["Settings", "/settings"],
  ]) {
    expect(nav.getByRole("link", { name: label })).toHaveAttribute("href", href);
  }
  expect(nav.getByRole("link", { name: "Trending" })).toHaveAttribute("aria-current", "page");
  expect(nav.getByRole("link", { name: "For You" })).not.toHaveAttribute("aria-current");
  expect(screen.getByRole("heading", { level: 1, name: "Trending" })).toBeVisible();
  for (const name of ["Recent headlines", "Trending movies this week", "High-engagement discussions"]) {
    expect(screen.getByRole("region", { name })).toBeVisible();
  }
  expect(screen.getAllByRole("article")).toHaveLength(sampleTrending.length);
  for (const item of sampleTrending) {
    if (item.imageUrl) {
      expect(screen.getByText(item.title).closest("article")?.querySelector("img")).toHaveAttribute("src", new URL(item.imageUrl, location.href).href);
    }
  }
});

it("filters all three content types and restores the full feed with the keyboard", async () => {
  const user = userEvent.setup();
  renderFeed();
  await screen.findAllByRole("article");

  expect(screen.getAllByRole("article")).toHaveLength(sampleFeed.length);
  for (const [label, type, title] of [
    ["News", "news", "The quiet comeback of the night train"],
    ["Movies", "movie", "After the Tide"],
    ["Social", "social", "Mira Chen"],
  ]) {
    const filter = screen.getByRole("button", { name: label });
    await user.click(filter);
    await screen.findByRole("heading", { name: title });
    expect(api.mock.lastCall?.[0].url).toContain(`/api/feed?type=${type}&category=technology`);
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

it("shows news sources, movie ratings and social identities in their respective cards", async () => {
  renderFeed();
  await screen.findAllByRole("article");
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

it("links featured news and movies independently of bookmarks and hides links while ordering", async () => {
  const user = userEvent.setup();
  const article = "https://publisher.example/story?id=42";
  const movie = "https://www.themoviedb.org/movie/42";
  api.mockResolvedValueOnce(page([
    { ...sampleFeed[0], externalUrl: article },
    { ...sampleFeed[2], id: "tmdb:42", externalUrl: movie },
    sampleFeed[3],
  ]));
  renderFeed();
  const read = await screen.findByRole("link", { name: /Read full article/ });
  const view = screen.getByRole("link", { name: /View on TMDB/ });
  expect(read).toHaveAttribute("href", article);
  expect(view).toHaveAttribute("href", movie);
  for (const link of [read, view]) {
    expect(link).toHaveAttribute("target", "_blank");
    expect(link).toHaveAttribute("rel", "noopener noreferrer");
  }
  const navigate = vi.fn();
  read.addEventListener("click", navigate);
  const bookmark = screen.getByRole("button", { name: "Bookmark " + sampleFeed[0].title });
  await user.click(bookmark);
  expect(bookmark).toHaveAttribute("aria-pressed", "true");
  expect(navigate).not.toHaveBeenCalled();
  await user.click(screen.getByRole("button", { name: "Customize order" }));
  expect(screen.queryByRole("link", { name: /Read full article|View on TMDB/ })).toBeNull();
  await user.click(screen.getByRole("button", { name: "Done" }));
  expect(screen.getAllByRole("link", { name: /Read full article|View on TMDB/ })).toHaveLength(2);
});

it("omits missing, unsafe, credentialed, malformed and misleading card destinations", () => {
  render(<StoreProvider>
    {[undefined, "javascript:alert(1)", "https://user:pass@example.org", "https://[bad"].map(externalUrl =>
      <ContentCard key={externalUrl ?? "missing"} item={{ ...sampleFeed[0], externalUrl }} />
    )}
    <ContentCard item={{ ...sampleFeed[2], externalUrl: "https://example.org/movie/42" }} />
    <ContentCard item={{ ...sampleFeed[3], externalUrl: "https://example.org/post" }} />
  </StoreProvider>);
  expect(screen.queryByRole("link")).toBeNull();
});

it("explains the empty collection and links back to the feed", () => {
  render(<StoreProvider><FavoritesPage /></StoreProvider>);

  expect(screen.getByRole("heading", { level: 1, name: "Favorites" })).toBeVisible();
  expect(screen.getByRole("heading", { name: "No favorites yet" })).toBeVisible();
  expect(screen.getByRole("link", { name: "Back to your feed" })).toHaveAttribute("href", "/");
});

it("shows accessible Settings controls with Redux defaults", () => {
  render(<StoreProvider><SettingsPage /></StoreProvider>);
  expect(screen.getByRole("heading", { level: 1, name: "Settings" })).toBeVisible();
  for (const name of ["News", "Movies", "Social"]) {
    expect(screen.getByRole("checkbox", { name })).toBeChecked();
  }
  expect(screen.getAllByRole("button", { pressed: true })).toHaveLength(7);
  expect(screen.getByRole("status")).toHaveTextContent("7 of 7 selected");
  expect(screen.getByRole("combobox", { name: "Preferred headline category" })).toHaveValue("technology");
  expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
  expect(screen.getByRole("button", { name: "Reset defaults" })).toBeEnabled();
});

it("keeps one content type enabled and restores access when another is checked", async () => {
  const user = userEvent.setup();
  const store = makeStore();
  render(<Provider store={store}><SettingsPage /></Provider>);
  const social = screen.getByRole("checkbox", { name: "Social" });
  const news = screen.getByRole("checkbox", { name: "News" });
  await user.click(news);
  await user.click(screen.getByRole("checkbox", { name: "Movies" }));
  expect(social).toBeDisabled();
  expect(social).toHaveAccessibleDescription(/Required until another/);
  await user.click(social);
  expect(store.getState().preferences.enabledContentTypes).toEqual(["social"]);
  await user.click(news);
  expect(social).toBeEnabled();
  expect(api).not.toHaveBeenCalled();
});

it("updates interests by keyboard and retains choices across a Settings remount without fetching", async () => {
  const user = userEvent.setup();
  const store = makeStore();
  const view = (visible: boolean) => <Provider store={store}>{visible && <SettingsPage />}</Provider>;
  const { rerender } = render(view(true));
  const name = "Programming and Development";
  screen.getByRole("button", { name }).focus();
  await user.keyboard(" ");
  expect(screen.getByRole("status")).toHaveTextContent("6 of 7 selected");
  expect(store.getState().preferences.selectedInterests).not.toContain(name);
  await user.selectOptions(screen.getByRole("combobox"), "science");
  expect(store.getState().preferences.preferredNewsCategory).toBe("science");
  rerender(view(false));
  rerender(view(true));
  expect(screen.getByRole("button", { name, pressed: false })).toBeVisible();
  expect(screen.getByRole("combobox")).toHaveValue("science");
  for (const chip of screen.getAllByRole("button", { pressed: true })) await user.click(chip);
  expect(screen.getByRole("status")).toHaveTextContent("0 of 7 selected");
  expect(store.getState().preferences.selectedInterests).toEqual([]);
  expect(api).not.toHaveBeenCalled();
});

it("applies theme changes globally and resets every preference without fetching", async () => {
  const store = makeStore();
  const defaults = store.getState().preferences;
  const user = userEvent.setup();
  render(<Provider store={store}><ThemePreference /><SettingsPage /></Provider>);
  await user.click(screen.getByRole("radio", { name: "Light" }));
  expect(store.getState().preferences.theme).toBe("light");
  expect(document.documentElement.dataset.theme).toBe("light");
  await user.click(screen.getByRole("checkbox", { name: "Movies" }));
  await user.click(screen.getByRole("button", { name: "Lifestyle and Design" }));
  await user.selectOptions(screen.getByRole("combobox"), "sports");
  await user.click(screen.getByRole("button", { name: "Reset defaults" }));
  expect(store.getState().preferences).toEqual(defaults);
  expect(document.documentElement.dataset.theme).toBe("dark");
  expect(screen.getByRole("radio", { name: "Dark" })).toBeChecked();
  expect(api).not.toHaveBeenCalled();
});

it("tracks system changes beyond Settings and cleans up on explicit selection and unmount", async () => {
  const user = userEvent.setup();
  const scheme = Object.assign(new EventTarget(), { matches: false });
  const remove = vi.spyOn(scheme, "removeEventListener");
  vi.stubGlobal("matchMedia", vi.fn(() => scheme));
  const { rerender, unmount } = render(<StoreProvider><SettingsPage /></StoreProvider>);
  await user.click(screen.getByRole("radio", { name: "System" }));
  expect(window.matchMedia).toHaveBeenCalledWith("(prefers-color-scheme: dark)");
  expect(document.documentElement.dataset.theme).toBe("light");
  rerender(<StoreProvider><FavoritesPage /></StoreProvider>);
  scheme.matches = true;
  scheme.dispatchEvent(new Event("change"));
  expect(document.documentElement.dataset.theme).toBe("dark");
  rerender(<StoreProvider><SettingsPage /></StoreProvider>);
  expect(screen.getByRole("radio", { name: "System" })).toBeChecked();
  await user.click(screen.getByRole("radio", { name: "Dark" }));
  expect(remove).toHaveBeenCalledOnce();
  scheme.matches = false;
  scheme.dispatchEvent(new Event("change"));
  expect(document.documentElement.dataset.theme).toBe("dark");
  await user.click(screen.getByRole("radio", { name: "System" }));
  unmount();
  expect(remove).toHaveBeenCalledTimes(2);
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
  render(<StoreProvider><DashboardLayout><TrendingPage /></DashboardLayout></StoreProvider>);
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
  render(<StoreProvider><MobileNavigation /></StoreProvider>);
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

const first = { ...sampleFeed[0], title: "From the API" };
const second = { ...sampleFeed[1], title: "Second result" };
const social = sampleFeed[3];
const retryMore = "Load more and retry sources";
const loadMore = () => screen.getByRole("button", { name: "Load more" });

it("shows skeletons then partial results with source-specific warnings", async () => {
  api.mockResolvedValueOnce(page([social], "next", {
    newsMode: "disabled",
    status: "partial", providers: {
      ...providers, newsapi: { status: "failed", error: "disabled" },
      tmdb: { status: "failed", error: "network" },
    },
  }));
  const { container } = renderFeed();
  expect(screen.getByRole("status")).toHaveTextContent("Loading feed");
  expect(container.querySelectorAll(".skeleton-card")).toHaveLength(6);
  expect(await screen.findByText(social.title)).toBeVisible();
  expect(screen.getByRole("alert")).toHaveTextContent(/current configuration.*TMDB/);
  expect(screen.getByRole("button", { name: retryMore })).toBeEnabled();
});

it("handles disabled news without offering retries", async () => {
  api.mockResolvedValueOnce(failed(true));
  renderFeed();
  expect(await screen.findByRole("alert")).toHaveTextContent("current configuration");
  expect(screen.queryByText("Try again")).toBeNull();
});

it("sanitizes 503 errors and retries into a successful empty state", async () => {
  api.mockResolvedValueOnce(failed()).mockResolvedValueOnce(page([]));
  renderFeed();
  expect(await screen.findByRole("alert")).toHaveTextContent("News");
  expect(document.body).not.toHaveTextContent("private upstream body");
  fireEvent.click(screen.getByText("Try again"));
  expect(await screen.findByText("No items in this filter")).toBeVisible();
  expect(screen.queryByRole("alert")).toBeNull();
});

it("retries only the failed cursor, keeps first occurrences and restores cached pages", async () => {
  const user = userEvent.setup();
  api.mockResolvedValueOnce(page([first], "opaque_-7")).mockResolvedValueOnce(failed())
    .mockResolvedValueOnce(page([{ ...first, title: "duplicate" }, second]))
    .mockResolvedValueOnce(page([]));
  renderFeed();
  await screen.findByText(first.title);
  expect(new URL(api.mock.calls[0][0].url).search).toBe("?type=all&category=technology");
  loadMore().focus();
  await user.keyboard("{Enter}");
  const retry = await screen.findByRole("button", { name: "Retry loading more" });
  expect(retry).toHaveFocus();
  expect(screen.getByText(first.title)).toBeVisible();
  await user.click(retry);
  await screen.findByText(second.title);
  expect(screen.queryByText("duplicate")).toBeNull();
  expect(screen.queryByText("Load more")).toBeNull();
  for (const [request] of api.mock.calls.slice(1)) {
    expect(new URL(request.url).searchParams.get("cursor")).toBe("opaque_-7");
  }
  await user.click(screen.getByText("Social"));
  await screen.findByText("No items in this filter");
  await user.click(screen.getByText("All content"));
  expect(screen.getAllByRole("article").map(node => node.querySelector("h3")?.textContent))
    .toEqual([first.title, second.title]);
  expect(api).toHaveBeenCalledTimes(4);
});

it("isolates a late response after changing filters", async () => {
  let finish!: (response: Response) => void;
  api.mockReturnValueOnce(new Promise(resolve => { finish = resolve; })).mockResolvedValueOnce(page([second]));
  renderFeed();
  fireEvent.click(screen.getByText("Movies"));
  await screen.findByText(second.title);
  await act(async () => finish(page([first])));
  fireEvent.click(screen.getByText("All content"));
  await screen.findByText(first.title);
  fireEvent.click(screen.getByText("Movies"));
  expect(screen.getByText(second.title)).toBeVisible();
  expect(screen.queryByText(first.title)).toBeNull();
  expect(api).toHaveBeenCalledTimes(2);
});

it.each(["empty", "duplicate", "failure", "partial"])("guards observer concurrency and pauses after %s", async kind => {
  let intersect!: () => void;
  const observe = vi.fn();
  vi.stubGlobal("IntersectionObserver", class {
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      intersect = () => callback([{ isIntersecting: true }]);
    }
    observe = observe;
    disconnect = vi.fn();
  });
  let finish!: (response: Response) => void;
  api.mockResolvedValueOnce(page([first], "one"))
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  renderFeed();
  await screen.findByText(first.title);
  fireEvent.scroll(window);
  act(() => { intersect(); intersect(); });
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  expect(screen.getByText(first.title)).toBeVisible();
  expect(await screen.findByRole("button", { name: "Loading more…" })).toBeDisabled();
  finish(kind === "failure" ? failed() : kind === "partial"
    ? page([second], "two", { status: "partial", providers: { ...providers, tmdb: { status: "failed", error: "timeout" } } })
    : page(kind === "empty" ? [] : [first], "two"));
  await screen.findByRole("button", { name: kind === "failure" ? "Retry loading more" : kind === "partial" ? retryMore : "Load more" });
  fireEvent.scroll(window);
  expect(observe).toHaveBeenCalledOnce();
  expect(api).toHaveBeenCalledTimes(2);
});

it("restricts images to bundled art and exact TMDB posters and handles broken posters", () => {
  const poster = "https://image.tmdb.org/t/p/w500/p.jpg";
  const { container, rerender } = render(<ContentImage kind="news" src={poster} sizes="100px" />);
  expect(container.querySelector("img")).toBeNull();
  for (const src of ["invalid", "javascript:x", "//evil.test/x", poster + "?x", poster + "#x", poster.replace("w500", "W500"),
    poster.replace("image", "user@image"), poster.replace(".jpg", ".svg"), poster.replace("p.jpg", "x/p.jpg"), poster.replace("https", "http"),
    poster.replace("w500", "original"), poster.replace("org", "org.evil.test"), "/art/../x.svg"]) {
    rerender(<ContentImage kind="movie" src={src} sizes="100px" />);
    expect(container.querySelector("img")).toBeNull();
  }
  for (const extension of ["jpg", "JPEG", "png", "WEBP", "JpG", "jpeg", "PNG", "webp"]) {
    rerender(<ContentImage kind="movie" src={poster.replace("jpg", extension)} sizes="100px" />);
    expect(container.querySelector("img")).toHaveAttribute("loading", "lazy");
  }
  rerender(<ContentImage kind="movie" src={poster} sizes="100px" alt="Poster for Pulse" />);
  fireEvent.error(screen.getByAltText("Poster for Pulse"));
  expect(container.querySelector("img")).toBeNull();
});

it("ends pagination when the server repeats an already consumed cursor", async () => {
  api.mockResolvedValueOnce(page([first], "again")).mockResolvedValueOnce(page([second], "again"));
  const { container } = renderFeed();
  await screen.findByText(first.title);
  expect(container.querySelector(".featured-card img")).toHaveAttribute("src", new URL(first.imageUrl!, location.href).href);
  expect(container.querySelector(".featured-card img")).toHaveAttribute("loading", "eager");
  fireEvent.click(loadMore());
  await screen.findByText(second.title);
  expect(screen.queryByText("Load more")).toBeNull();
});

it("keeps prior cards and stops retrying when only disabled news remains", async () => {
  api.mockResolvedValueOnce(page([social], "last", {
    status: "partial", newsMode: "disabled", providers: { ...providers, newsapi: { status: "failed", error: "disabled" } },
  })).mockResolvedValueOnce(failed(true));
  renderFeed();
  await screen.findByText(social.title);
  fireEvent.click(loadMore());
  expect(await screen.findByText(/Couldn’t load more/)).toHaveTextContent("current configuration");
  expect(screen.getByText(social.title)).toBeVisible();
  expect(screen.queryByRole("button", { name: /more/i })).toBeNull();
});

it("renders complete editorial headlines without reserving space for publisher images", async () => {
  const title = "A new report on " + "technology".repeat(25);
  const imageUrl = "https://publisher.example/photo.jpg";
  api.mockResolvedValueOnce(page([{ ...first, title, imageUrl }, { ...second, imageUrl }]));
  const { container } = renderFeed();
  await screen.findByRole("heading", { name: title });
  expect(screen.getByText("Featured story")).toBeVisible();
  expect(screen.getByText(second.title)).toBeVisible();
  expect(container.querySelector(".news-card .content-type")).toHaveTextContent("News");
  expect(container.querySelector("img, .news-art, .image-fallback")).toBeNull();
  expect(container.innerHTML).not.toContain(imageUrl);
});

const partial = {
  status: "partial",
  providers: {
    ...providers,
    newsapi: { status: "failed", error: "network" },
    tmdb: { status: "failed", error: "timeout" },
  },
};
const newsOnly = {
  providers: { ...providers, tmdb: { status: "excluded" }, social: { status: "excluded" } },
};

it("continues cached All content independently of News and clears only recovered warnings", async () => {
  api.mockResolvedValueOnce(page([social], "resume", partial))
    .mockResolvedValueOnce(page([first], null, newsOnly))
    .mockResolvedValueOnce(page([first, social], "later", {
      status: "partial", providers: { ...providers, tmdb: partial.providers.tmdb },
    }));
  renderFeed();
  expect(await screen.findByRole("alert")).toHaveTextContent("News, Movies (TMDB)");
  fireEvent.click(screen.getByRole("button", { name: "News" }));
  await screen.findByText(first.title);
  fireEvent.click(screen.getByText("All content"));
  expect(screen.queryByText(first.title)).toBeNull();
  expect(screen.getByText(social.title)).toBeVisible();
  expect(api).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByRole("button", { name: retryMore }));
  await screen.findByText(first.title);
  expect(screen.getByText(social.title)).toBeVisible();
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.getByRole("alert")).toHaveTextContent("Movies (TMDB)");
  expect(screen.getByRole("alert")).not.toHaveTextContent("News");
  expect(api).toHaveBeenCalledTimes(3);
  expect(new URL(api.mock.calls[2][0].url).search).toBe("?type=all&category=technology&cursor=resume");
});

it("keeps partial results without inventing a missing continuation", async () => {
  api.mockResolvedValueOnce(page([social], null, partial));
  renderFeed();
  expect(await screen.findByRole("alert")).toHaveTextContent("No continuation");
  expect(screen.getByText(social.title)).toBeVisible();
  expect(screen.queryByRole("button", { name: /more/i })).toBeNull();
  expect(api).toHaveBeenCalledOnce();
});

function paginationObservers() {
  const observers: { intersect: () => void; disconnect: ReturnType<typeof vi.fn>; observe: ReturnType<typeof vi.fn> }[] = [];
  vi.stubGlobal("IntersectionObserver", class {
    observe = vi.fn();
    disconnect = vi.fn();
    constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
      observers.push({ ...this, intersect: () => callback([{ isIntersecting: true }]) });
    }
  });
  return observers;
}

it("requires another scroll after each successful automatic page", async () => {
  const observers = paginationObservers();
  api.mockResolvedValueOnce(page([first], "one")).mockResolvedValueOnce(page([second], "two"))
    .mockResolvedValueOnce(page([social]));
  renderFeed();
  await screen.findByText(first.title);
  bookmark(first.title).focus();
  fireEvent.scroll(window);
  act(() => observers[0].intersect());
  await screen.findByText(second.title);
  const next = observers.at(-1)!;
  expect(next.observe).not.toHaveBeenCalled();
  act(() => next.intersect());
  expect(api).toHaveBeenCalledTimes(2);
  fireEvent.scroll(window);
  expect(next.observe).toHaveBeenCalledOnce();
  act(() => { next.intersect(); next.intersect(); });
  await screen.findByText(social.title);
  expect(bookmark(first.title)).toHaveFocus();
  expect(api).toHaveBeenCalledTimes(3);
});

it("disconnects observers and removes pending scroll listeners on filter change and unmount", async () => {
  const observers = paginationObservers();
  const add = vi.spyOn(window, "addEventListener");
  const remove = vi.spyOn(window, "removeEventListener");
  api.mockResolvedValueOnce(page([social], "one")).mockResolvedValueOnce(page([first], "two", newsOnly));
  const { unmount } = renderFeed();
  await screen.findByText(social.title);
  fireEvent.click(screen.getByRole("button", { name: "News" }));
  await screen.findByText(first.title);
  expect(observers[0].disconnect).toHaveBeenCalled();
  fireEvent.scroll(window);
  expect(observers[0].observe).not.toHaveBeenCalled();
  unmount();
  const listeners = add.mock.calls.filter(([type]) => type === "scroll");
  expect(listeners.length).toBeGreaterThanOrEqual(2);
  for (const [, listener] of listeners) expect(remove).toHaveBeenCalledWith("scroll", listener);
  for (const observer of observers) {
    expect(observer.disconnect).toHaveBeenCalled();
    act(() => observer.intersect());
  }
  expect(api).toHaveBeenCalledTimes(2);
});

it("stores a late continuation only in the original filter", async () => {
  let finish!: (response: Response) => void;
  api.mockResolvedValueOnce(page([social], "pending"))
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(page([first], null, newsOnly));
  const store = makeStore();
  const selectAll = contentApi.endpoints.getFeed.select({ type: "all", category: "technology" });
  render(<Provider store={store}><FeedPage /></Provider>);
  await screen.findByText(social.title);
  fireEvent.click(loadMore());
  await screen.findByText("Loading more…", { selector: "button" });
  fireEvent.click(screen.getByRole("button", { name: "News" }));
  await screen.findByText(first.title);
  expect(screen.queryByText(social.title)).toBeNull();
  finish(page([second]));
  await waitFor(() => expect(selectAll(store.getState()).data?.pages).toHaveLength(2));
  expect(screen.getByRole("button", { name: "News" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.queryByText(second.title)).toBeNull();
  expect(screen.getByText(first.title)).toBeVisible();
  fireEvent.click(screen.getByText("All content"));
  expect(await screen.findByText(second.title)).toBeVisible();
  expect(screen.getByText(social.title)).toBeVisible();
  expect(screen.queryByText(first.title)).toBeNull();
  expect(api).toHaveBeenCalledTimes(3);
});

it("labels simulated social content and exposes engagement as text only", () => {
  const { container } = render(<StoreProvider><ContentCard item={{
    type: "social", id: "social:example", source: "Simulated social post",
    authorName: "Lena Venn", authorHandle: "@demo_focus", authorDescriptor: "Accessibility engineer",
    publishedAt: "2026-05-21T18:20:00Z", category: "Programming and Development",
    title: "Focus after Escape", description: "Where does keyboard focus land?",
    tags: ["Accessibility", "Keyboard"], engagement: { likes: 84, comments: 12, shares: 0 },
  }} /></StoreProvider>);
  expect(screen.getByRole("heading", { name: "Focus after Escape" })).toBeVisible();
  for (const text of ["LV", "Lena Venn", "@demo_focus", "Accessibility engineer", "May 21, 2026",
    "Programming and Development", "Where does keyboard focus land?", "Accessibility", "Keyboard",
    "Simulated social post and engagement"]) {
    expect(screen.getByText(text, { exact: text !== "Accessibility engineer" })).toBeVisible();
  }
  expect(container.querySelector("time")).toHaveAttribute("datetime", "2026-05-21T18:20:00Z");
  const stats = within(screen.getByRole("list", { name: "Simulated engagement" })).getAllByRole("listitem");
  expect(stats.map(item => item.textContent)).toEqual(["84 likes", "12 comments", "0 shares"]);
  expect(screen.getByRole("button")).toHaveAccessibleName("Bookmark Focus after Escape");
  expect(screen.queryByRole("link")).toBeNull();
});

it("isolates preference pages, retries with their cursor and permits excluded News exploration", async () => {
  const movie = sampleFeed.find(item => item.type === "movie")!;
  const store = makeStore();
  const pending = Promise.withResolvers<Response>();
  api.mockReturnValueOnce(pending.promise)
    .mockResolvedValueOnce(page([social], "personal", { status: "partial", providers: {
      newsapi: { status: "excluded" }, tmdb: { status: "failed", error: "timeout" }, social: { status: "success" },
    } }))
    .mockResolvedValueOnce(page([movie, social]))
    .mockResolvedValueOnce(page([first]));
  render(<Provider store={store}><FeedPage /></Provider>);
  await waitFor(() => expect(api).toHaveBeenCalledTimes(1));
  act(() => {
    store.dispatch(toggleContentType("news"));
    store.dispatch(toggleInterest("Technology and AI"));
  });
  await screen.findByText(social.title);
  expect(screen.getByRole("alert")).not.toHaveTextContent("News");
  const params = new URL(api.mock.calls[1][0].url).searchParams;
  expect(params.get("sources")).toBe("movie,social");
  expect(params.get("interests")).toBe("programming,career,movies,science,business,lifestyle");
  pending.resolve(page([first]));
  const select = contentApi.endpoints.getFeed.select({ type: "all", category: "technology" });
  await waitFor(() => expect(select(store.getState()).data?.pages).toHaveLength(1));
  expect(screen.queryByText(first.title)).toBeNull();
  act(() => {
    store.dispatch(setTheme("light"));
    store.dispatch(setPreferredNewsCategory("sports"));
  });
  expect(api).toHaveBeenCalledTimes(2);
  fireEvent.click(screen.getByText(retryMore));
  await screen.findByText(movie.title);
  params.set("cursor", "personal");
  expect(new URL(api.mock.calls[2][0].url).searchParams.toString()).toBe(params.toString());
  expect(screen.queryByRole("alert")).toBeNull();
  expect(screen.getAllByRole("article")).toHaveLength(2);
  fireEvent.click(screen.getByRole("button", { name: "News" }));
  await screen.findByText(first.title);
  expect(new URL(api.mock.calls[3][0].url).search).toBe("?type=news&category=sports");
  fireEvent.click(screen.getByText("All content"));
  await screen.findByText(movie.title);
  expect(api).toHaveBeenCalledTimes(4);
});

it("starts fresh for a changed headline category without flashing old cards", async () => {
  const store = makeStore();
  const pending = Promise.withResolvers<Response>();
  api.mockResolvedValueOnce(page([first], "old")).mockReturnValueOnce(pending.promise);
  render(<Provider store={store}><FeedPage /></Provider>);
  await screen.findByText(first.title);
  act(() => { store.dispatch(setPreferredNewsCategory("science")); });
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  expect(screen.queryByText(first.title)).toBeNull();
  expect(new URL(api.mock.calls[1][0].url).search).toBe("?type=all&category=science");
  pending.resolve(page([second]));
  await screen.findByText(second.title);
});

function searchBox() {
  return screen.getByRole("searchbox", { name: "Search feed" });
}

function submit(value: string) {
  fireEvent.change(searchBox(), { target: { value } });
  fireEvent.submit(screen.getByRole("search"));
}

function dashboard(store = makeStore()) {
  return render(<Provider store={store}><DashboardLayout><FeedPage /></DashboardLayout></Provider>);
}

it("waits 400 ms after the last edit, ignores short input and cancels pending searches on clear", async () => {
  api.mockResolvedValueOnce(page([first])).mockResolvedValueOnce(page([second]));
  dashboard();
  await screen.findByText(first.title);
  vi.useFakeTimers();
  try {
    const edit = (value: string) => fireEvent.change(searchBox(), { target: { value } });
    for (const value of ["  ", "a", "a".repeat(101)]) {
      edit(value);
      await act(() => vi.advanceTimersByTimeAsync(500));
    }
    edit("art");
    await act(() => vi.advanceTimersByTimeAsync(300));
    edit(" artificial   intelligence ");
    await act(() => vi.advanceTimersByTimeAsync(399));
    expect(api).toHaveBeenCalledTimes(1);
    await act(() => vi.advanceTimersByTimeAsync(1));
    expect(new URL(api.mock.calls[1][0].url).search).toBe("?q=artificial+intelligence&type=all");
    submit("instant");
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(api).toHaveBeenCalledTimes(3);
    edit("cancel");
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(searchBox()).toHaveFocus();
    expect(screen.getByText(first.title)).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(500));
    expect(api).toHaveBeenCalledTimes(3);
  } finally {
    vi.useRealTimers();
  }
});

it("submits once with Enter from Settings and carries the effective query to the dashboard", async () => {
  const store = makeStore();
  usePathname.mockReturnValue("/settings");
  push.mockClear();
  const view = render(<Provider store={store}><DashboardLayout><SettingsPage /></DashboardLayout></Provider>);
  const user = userEvent.setup();
  await user.type(searchBox(), "film{Enter}");
  expect(push).toHaveBeenCalledWith("/");
  expect(api).not.toHaveBeenCalled();
  usePathname.mockReturnValue("/");
  view.rerender(<Provider store={store}><DashboardLayout><FeedPage /></DashboardLayout></Provider>);
  await screen.findByText("15 results loaded");
  expect(screen.getByText("Results for “film”")).toBeVisible();
  expect(searchBox()).toHaveValue("film");
  expect(push).toHaveBeenCalledTimes(1);
  expect(api).toHaveBeenCalledTimes(1);
  expect(new URL(api.mock.calls[0][0].url).pathname).toBe("/api/search");
});

it("keeps late searches isolated and restores the compatible search cache", async () => {
  const pending = Promise.withResolvers<Response>();
  const store = makeStore();
  api.mockResolvedValueOnce(page([])).mockReturnValueOnce(pending.promise).mockResolvedValueOnce(page([second]));
  dashboard(store);
  await screen.findByText("No items in this filter");
  submit("old");
  await waitFor(() => expect(api).toHaveBeenCalledTimes(2));
  submit("new");
  await screen.findByText(second.title);
  pending.resolve(page([first]));
  const old = contentApi.endpoints.search.select({ q: "old", type: "all" });
  await waitFor(() => expect(old(store.getState()).data?.pages).toHaveLength(1));
  expect(screen.queryByText(first.title)).toBeNull();
  submit("old");
  expect(screen.getByText(first.title)).toBeVisible();
  expect(screen.queryByText(second.title)).toBeNull();
  expect(api).toHaveBeenCalledTimes(3);
});

it("filters independently of preferences, ignores theme changes and restores cached feed pages on Escape", async () => {
  const store = makeStore();
  store.dispatch(toggleContentType("news"));
  api.mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([social], "feed-more"))
    .mockResolvedValueOnce(page([second])).mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([first]));
  dashboard(store);
  await screen.findByText("No items in this filter");
  fireEvent.click(screen.getByText("Social"));
  await screen.findByText(social.title);
  fireEvent.click(loadMore());
  await screen.findByText(second.title);
  submit("train");
  await screen.findByText("No results found");
  expect(screen.getByText("All")).toHaveAttribute("aria-pressed", "true");
  fireEvent.click(screen.getByText("News"));
  await screen.findByText(first.title);
  expect(new URL(api.mock.calls[4][0].url).search).toBe("?q=train&type=news");
  act(() => { store.dispatch(setTheme("light")); });
  fireEvent.keyDown(searchBox(), { key: "Escape" });
  expect(screen.getByRole("button", { name: "Social" })).toHaveAttribute("aria-pressed", "true");
  expect(screen.getByText(second.title)).toBeVisible();
  expect(screen.getByText(social.title)).toBeVisible();
  expect(api).toHaveBeenCalledTimes(5);
});

it("keeps partial results through continuation errors, retries the cursor and stops on repetition", async () => {
  api.mockResolvedValueOnce(page([])).mockResolvedValueOnce(page([first], "resume", {
    status: "partial", providers: { ...providers, tmdb: { status: "failed", error: "timeout" } },
  })).mockResolvedValueOnce(failed()).mockResolvedValueOnce(page([first, second], "resume"));
  dashboard();
  await screen.findByText("No items in this filter");
  submit("travel");
  await screen.findByText(first.title);
  expect(screen.getByRole("alert")).toHaveTextContent("TMDB");
  fireEvent.click(screen.getByText(retryMore));
  await screen.findByText("Retry loading more");
  expect(screen.getByText(first.title)).toBeVisible();
  act(() => screen.getByText("Retry loading more").focus());
  fireEvent.click(screen.getByText("Retry loading more"));
  await screen.findByText("2 results loaded");
  expect(screen.getByText("2 results loaded")).toHaveFocus();
  expect(screen.getAllByRole("article")).toHaveLength(2);
  expect(screen.queryByText("Load more")).toBeNull();
  for (const [req] of api.mock.calls.slice(2)) {
    expect(new URL(req.url).search).toBe("?q=travel&type=all&cursor=resume");
  }
});

it("does not report a genuine miss when sources are unavailable", async () => {
  api.mockResolvedValueOnce(page([])).mockResolvedValueOnce(failed()).mockResolvedValueOnce(page([], null, {
    status: "partial", providers: { ...providers, newsapi: { status: "failed", error: "disabled" } },
  }));
  dashboard();
  await screen.findByText("No items in this filter");
  submit("unavailable");
  fireEvent.click(await screen.findByText("Try again"));
  await screen.findByText(/News is unavailable/);
  expect(screen.queryByText("No results found")).toBeNull();
});

function bookmark(title: string) {
  return screen.getByRole("button", { name: `Bookmark ${title}` });
}

it("shares keyboard bookmarks for featured and standard news, movies and posts across feed and search", async () => {
  const user = userEvent.setup();
  const store = makeStore();
  const view = dashboard(store);
  await screen.findAllByRole("article");
  const [featured, news, movie, post] = sampleFeed;
  const button = bookmark(featured.title);
  expect(button.closest("article")).toHaveClass("featured-card");
  expect(button).toHaveAttribute("aria-pressed", "false");
  button.focus();
  await user.keyboard("{Enter}");
  expect(button).toHaveAttribute("aria-pressed", "true");
  await user.keyboard(" ");
  expect(button).toHaveAttribute("aria-pressed", "false");
  for (const item of [featured, news, movie, post]) await user.click(bookmark(item.title));
  expect(screen.getByRole("link", { name: "Favorites 4 saved" })).toBeVisible();
  expect(api).toHaveBeenCalledTimes(1);

  api.mockResolvedValueOnce(page([first, second]));
  submit("train");
  await screen.findByText(first.title);
  expect(bookmark(first.title)).toHaveAttribute("aria-pressed", "true");
  await user.click(bookmark(first.title));
  await user.click(bookmark(first.title));
  expect(api).toHaveBeenCalledTimes(2);
  view.rerender(<Provider store={store}><FavoritesPage /></Provider>);
  act(() => {
    store.dispatch(contentApi.util.resetApiState());
    store.dispatch(toggleContentType("news"));
    store.dispatch(setTheme("light"));
  });
  expect(screen.getByText(first.title)).toBeVisible();
  expect(screen.getByText(news.title)).toBeVisible();
  expect(screen.getByText("Showing 4 of 4 saved")).toBeVisible();
  expect(api).toHaveBeenCalledTimes(2);
});

it("keeps Trending disclosures, filters locally and restores focus through both empty states", async () => {
  const user = userEvent.setup();
  const store = makeStore();
  const [news, movie, post] = sampleTrending;
  for (const item of [news, movie, post]) store.dispatch(addFavorite({ ...item, sample: true }));
  const view = render(<Provider store={store}><DashboardLayout><FavoritesPage /></DashboardLayout></Provider>);
  stubMobileDialog();
  await user.click(screen.getByRole("button", { name: "Open navigation" }));
  expect(within(screen.getByRole("dialog")).getByRole("link", { name: "Favorites 3 saved" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Close navigation" }));
  view.rerender(<Provider store={store}><DashboardLayout><FavoritesPage /></DashboardLayout></Provider>);
  for (const [name, item] of [["News", news], ["Social", post], ["Movies", movie]] as const) {
    await user.click(screen.getByRole("button", { name }));
    expect(screen.getByText("Showing 1 of 3 saved")).toBeVisible();
    const card = within(screen.getByRole("article"));
    expect(card.getByText(item.title)).toBeVisible();
    expect(card.getByText("Sample content")).toBeVisible();
  }
  bookmark(movie.title).focus();
  await user.keyboard("{Enter}");
  const heading = screen.getByRole("heading", { name: "Saved items" });
  expect(heading).toHaveFocus();
  expect(screen.getByText("No favorites in this category")).toBeVisible();
  expect(screen.getByRole("link", { name: "Favorites 2 saved" })).toBeVisible();
  await user.click(screen.getByRole("button", { name: "Show all favorites" }));
  expect(screen.getAllByRole("article")).toHaveLength(2);
  await user.click(bookmark(news.title));
  await user.click(bookmark(post.title));
  expect(heading).toHaveFocus();
  expect(screen.getByText("No favorites yet")).toBeVisible();
  expect(screen.getByRole("link", { name: "Favorites 0 saved" })).toBeVisible();
  expect(api).not.toHaveBeenCalled();
});

it("returns from empty Favorites to the personalized feed even with an active search", () => {
  const store = makeStore();
  store.dispatch(submitSearch("train"));
  usePathname.mockReturnValue("/favorites");
  render(<Provider store={store}><DashboardLayout><FavoritesPage /></DashboardLayout></Provider>);
  expect(searchBox()).toHaveValue("train");
  window.addEventListener("click", event => event.preventDefault(), { once: true });
  fireEvent.click(screen.getByRole("link", { name: "Back to your feed" }));
  expect(store.getState().search).toBe("");
  expect(searchBox()).toHaveValue("");
  expect(api).not.toHaveBeenCalled();
});

it("shares Trending bookmarks across navigation without preference or search refetches", async () => {
  const store = makeStore();
  const user = userEvent.setup();
  const view = render(<Provider store={store}><TrendingPage /></Provider>);
  await screen.findByText(sampleTrending[0].title);
  for (const item of sampleTrending.slice(0, 3)) await user.click(bookmark(item.title));
  act(() => {
    store.dispatch(toggleContentType("news"));
    store.dispatch(toggleInterest("Technology and AI"));
    store.dispatch(setPreferredNewsCategory("sports"));
    store.dispatch(setTheme("light"));
    store.dispatch(submitSearch("train"));
  });
  view.rerender(<Provider store={store}><FavoritesPage /></Provider>);
  expect(screen.getAllByRole("article")).toHaveLength(3);
  await user.click(bookmark(sampleTrending[0].title));
  view.rerender(<Provider store={store}><TrendingPage /></Provider>);
  expect(bookmark(sampleTrending[0].title)).toHaveAttribute("aria-pressed", "false");
  expect(bookmark(sampleTrending[1].title)).toHaveAttribute("aria-pressed", "true");
  expect(api).toHaveBeenCalledTimes(1);
  expect(new URL(api.mock.calls[0][0].url).pathname).toBe("/api/trending");
});

it("keeps discussions during a retry and distinguishes disabled news from an empty movie list", async () => {
  const newsapi = { status: "failed", error: "disabled", items: [] };
  api.mockResolvedValueOnce(trending({ newsapi, tmdb: { status: "failed", error: "timeout", items: [] } }));
  let resolve!: (value: Response) => void;
  api.mockReturnValueOnce(new Promise(done => { resolve = done; }));
  render(<StoreProvider><TrendingPage /></StoreProvider>);
  expect(await screen.findByText(/NewsAPI Developer/)).toBeVisible();
  expect(screen.getAllByRole("button", { name: /Retry/ })).toHaveLength(1);
  await userEvent.click(screen.getByRole("button", { name: /Retry Trending movies/ }));
  expect(screen.getByText(sampleTrending[2].title)).toBeVisible();
  resolve(trending({ newsapi, tmdb: { status: "success", items: [] } }));
  expect(await screen.findByText(/no suitable items/)).toBeVisible();
  expect(screen.queryByRole("button", { name: /Retry/ })).toBeNull();
});

it("offers safe recovery after a complete Trending failure", async () => {
  api.mockResolvedValueOnce(failed());
  render(<StoreProvider><TrendingPage /></StoreProvider>);
  expect(await screen.findByRole("alert")).toHaveTextContent("temporarily unavailable");
  expect(screen.queryByText(/private upstream/)).toBeNull();
  await userEvent.click(screen.getByRole("button", { name: "Try again" }));
  expect(await screen.findByText(sampleTrending[0].title)).toBeVisible();
});

it.each(["technology", ""])("discards a pending edit on navigation and restores '%s' on return", async query => {
  const store = makeStore();
  store.dispatch(submitSearch(query));
  const view = dashboard(store);
  await screen.findByText(query ? "15 results loaded" : "15 items");
  vi.useFakeTimers();
  try {
    fireEvent.change(searchBox(), { target: { value: "movies" } });
    usePathname.mockReturnValue("/favorites");
    view.rerender(<Provider store={store}><DashboardLayout><FavoritesPage /></DashboardLayout></Provider>);
    expect(searchBox()).toHaveValue(query);
    act(() => vi.advanceTimersByTime(500));
    expect(store.getState().search).toBe(query);
    usePathname.mockReturnValue("/");
    view.rerender(<Provider store={store}><DashboardLayout><FeedPage /></DashboardLayout></Provider>);
    expect(searchBox()).toHaveValue(query);
    expect(screen.getByText(query ? "Results for “technology”" : "Your daily pulse.")).toBeVisible();
    expect(api).toHaveBeenCalledOnce();
  } finally {
    vi.useRealTimers();
  }
});

const disabledNews = {
  status: "partial", newsMode: "disabled",
  providers: { ...providers, newsapi: { status: "failed", error: "disabled" } },
};

it.each(["feed", "search"])("allows guarded %s scrolling when only news is disabled", async mode => {
  const observers = paginationObservers();
  const store = makeStore();
  if (mode === "search") store.dispatch(submitSearch("film"));
  api.mockResolvedValueOnce(page([social], "next", disabledNews))
    .mockResolvedValueOnce(page([second], null, disabledNews));
  dashboard(store);
  await screen.findByText(social.title);
  expect(loadMore()).toBeEnabled();
  act(() => observers[0].intersect());
  expect(api).toHaveBeenCalledOnce();
  fireEvent.scroll(window);
  act(() => observers[0].intersect());
  await screen.findByText(second.title);
  expect(screen.getByRole("alert")).toHaveTextContent("News is unavailable");
  expect(api).toHaveBeenCalledTimes(2);
  expect(screen.queryByText("Load more")).toBeNull();
});

it("requires manual recovery for empty partial feed pages before showing a genuine empty state", async () => {
  const observers = paginationObservers();
  api.mockResolvedValueOnce(page([], "retry", partial)).mockResolvedValueOnce(page([]));
  renderFeed();
  expect(await screen.findByRole("alert")).toHaveTextContent("Temporarily unavailable");
  expect(screen.queryByText("No items in this filter")).toBeNull();
  expect(observers).toHaveLength(0);
  fireEvent.click(screen.getByText(retryMore));
  await screen.findByText("No items in this filter");
  expect(screen.queryByRole("alert")).toBeNull();
});

it("discloses disabled news without a retry or a false empty feed", async () => {
  api.mockResolvedValueOnce(page([], null, disabledNews));
  renderFeed();
  expect(await screen.findByRole("alert")).toHaveTextContent("News is unavailable");
  expect(screen.queryByText("No items in this filter")).toBeNull();
  expect(screen.queryByRole("button", { name: /retry|try again|load more/i })).toBeNull();
});

it("keeps an active search continuation isolated through theme changes and clearing search", async () => {
  const store = makeStore();
  let finish!: (response: Response) => void;
  api.mockResolvedValueOnce(page([first])).mockResolvedValueOnce(page([social], "next"))
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  dashboard(store);
  await screen.findByText(first.title);
  submit("train");
  await screen.findByText(social.title);
  fireEvent.click(loadMore());
  await waitFor(() => expect(api).toHaveBeenCalledTimes(3));
  act(() => { store.dispatch(setTheme("light")); });
  expect(screen.getByText(social.title)).toBeVisible();
  expect(screen.getByRole("button", { name: "Loading more…" })).toBeDisabled();
  fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
  expect(screen.getByText(first.title)).toBeVisible();
  finish(page([second]));
  const select = contentApi.endpoints.search.select({ q: "train", type: "all" });
  await waitFor(() => expect(select(store.getState()).data?.pages).toHaveLength(2));
  expect(screen.queryByText(second.title)).toBeNull();
  expect(screen.getByText(first.title)).toBeVisible();
  expect(api).toHaveBeenCalledTimes(3);
});

function cardTitles() {
  return screen.getAllByRole("heading", { level: 3 }).map(heading => heading.textContent);
}

it("keeps the same card and failed poster through customization, moves and reset", async () => {
  const movie = sampleFeed[2];
  api.mockResolvedValueOnce(page([movie, social]));
  dashboard();
  const poster = await screen.findByAltText(`Poster for ${movie.title}`);
  const article = poster.closest("article");
  fireEvent.error(poster);
  fireEvent.click(screen.getByText("Customize order"));
  fireEvent.click(screen.getByLabelText(`Move later: ${movie.title}`));
  expect(bookmark(movie.title).closest("article")).toBe(article);
  fireEvent.click(screen.getByText("Done"));
  fireEvent.click(screen.getByText("Reset order"));
  expect(bookmark(movie.title).closest("article")).toBe(article);
  expect(article?.querySelector(".image-fallback")).toBeInTheDocument();
  expect(api).toHaveBeenCalledOnce();
});

it("keeps keyboard movement and focus when motion preferences change", async () => {
  const media = new EventTarget();
  const preference = Object.assign(media, { matches: false });
  const original = window.matchMedia;
  vi.stubGlobal("matchMedia", (query: string) =>
    query === "(prefers-reduced-motion: reduce)" ? preference : original(query));
  const remove = vi.spyOn(media, "removeEventListener");
  api.mockResolvedValueOnce(page([social, second]));
  const view = dashboard();
  fireEvent.click(await screen.findByText("Customize order"));
  act(() => {
    preference.matches = true;
    media.dispatchEvent(new Event("change"));
  });
  screen.getByLabelText(`Move later: ${social.title}`).focus();
  await userEvent.setup().keyboard("{Enter}");
  expect(cardTitles()).toEqual([second.title, social.title]);
  expect(screen.getByLabelText(`Move earlier: ${social.title}`)).toHaveFocus();
  view.unmount();
  expect(remove).toHaveBeenCalledWith("change", expect.any(Function));
});

it("moves ordinary cards by keyboard, keeps focus and bookmarks, then restores recommendations", async () => {
  const user = userEvent.setup();
  const store = makeStore();
  api.mockResolvedValueOnce(page([first, second, social]));
  dashboard(store);
  await user.click(await screen.findByText("Customize order"));
  const earlier = (title: string) => screen.getByRole("button", { name: `Move earlier: ${title}` });
  const later = (title: string) => screen.getByRole("button", { name: `Move later: ${title}` });
  expect(earlier(second.title)).toBeDisabled();
  expect(later(social.title)).toBeDisabled();
  expect(screen.queryByLabelText(`Move later: ${first.title}`)).toBeNull();
  later(second.title).focus();
  await user.keyboard("{Enter}");
  expect(earlier(second.title)).toHaveFocus();
  expect(screen.getByText(`${second.title} moved to position 2 of 2.`)).toHaveAttribute("aria-live", "polite");
  expect(cardTitles()).toEqual([first.title, social.title, second.title]);
  expect(bookmark(first.title).closest("article")).toHaveClass("featured-card");
  await user.keyboard(" ");
  expect(cardTitles()).toEqual([first.title, second.title, social.title]);
  await user.click(earlier(social.title));
  await user.click(bookmark(social.title));
  await user.click(screen.getByText("Done"));
  expect(screen.queryByLabelText(/Move earlier/)).toBeNull();
  act(() => { store.dispatch(setTheme("light")); });
  expect(cardTitles()).toEqual([first.title, social.title, second.title]);
  await user.click(screen.getByText("Reset order"));
  expect(screen.getByText("Customize order")).toHaveFocus();
  expect(cardTitles()).toEqual([first.title, second.title, social.title]);
  expect(bookmark(social.title)).toHaveAttribute("aria-pressed", "true");
  expect(api).toHaveBeenCalledOnce();
});

it("pauses automatic loading while editing, appends unique cards and restores order after search", async () => {
  const observers = paginationObservers();
  const movie = sampleFeed[2];
  api.mockResolvedValueOnce(page([social, movie], "more"))
    .mockResolvedValueOnce(page([movie, second]))
    .mockResolvedValueOnce(page([social, movie]));
  dashboard();
  await screen.findByText("Customize order");
  fireEvent.scroll(window);
  fireEvent.click(screen.getByText("Customize order"));
  fireEvent.click(screen.getByLabelText(`Move earlier: ${movie.title}`));
  const existing = bookmark(movie.title);
  act(() => observers[0].intersect());
  expect(api).toHaveBeenCalledOnce();
  fireEvent.click(loadMore());
  await screen.findByText(second.title);
  expect(bookmark(movie.title)).toBe(existing);
  expect(cardTitles()).toEqual([movie.title, social.title, second.title]);
  submit("train");
  await screen.findByText("2 results loaded");
  expect(cardTitles()).toEqual([social.title, movie.title]);
  expect(screen.queryByText("Customize order")).toBeNull();
  expect(screen.queryByText("Done")).toBeNull();
  fireEvent.keyDown(searchBox(), { key: "Escape" });
  expect(screen.getByText("Customize order")).toBeVisible();
  expect(cardTitles()).toEqual([movie.title, social.title, second.title]);
  expect(api).toHaveBeenCalledTimes(3);
});

it("scopes handles and saved orders to the current view across filters and remounts", async () => {
  const store = makeStore();
  const movie = sampleFeed[2];
  api.mockResolvedValueOnce(page([social, movie])).mockResolvedValueOnce(page([movie, sampleFeed[5]]));
  const view = dashboard(store);
  fireEvent.click(await screen.findByText("Customize order"));
  expect(screen.getAllByTitle("Drag to reorder")[0]).toHaveAttribute("draggable", "true");
  expect(bookmark(movie.title)).not.toHaveAttribute("draggable", "true");
  fireEvent.click(screen.getByLabelText(`Move later: ${social.title}`));
  fireEvent.click(screen.getByRole("button", { name: "Movies" }));
  await screen.findByText("Customize order");
  expect(screen.queryByText("Reset order")).toBeNull();
  view.unmount();
  dashboard(store);
  expect(cardTitles()).toEqual([movie.title, social.title]);
  expect(screen.queryByText("Done")).toBeNull();
  expect(api).toHaveBeenCalledTimes(2);
});

it("requests only the restored personalized feed under Strict Mode and restores the theme", async () => {
  const raw = JSON.stringify({ version: 1, preferences: {
    theme: "light", preferredNewsCategory: "science", selectedInterests: ["Technology and AI"],
    enabledContentTypes: ["news", "social"],
  } });
  localStorage.setItem(storageKey, raw);
  const writes = vi.spyOn(Storage.prototype, "setItem");
  render(<StrictMode><StoreProvider><FeedPage /></StoreProvider></StrictMode>);
  await screen.findAllByRole("article");
  expect(api).toHaveBeenCalledOnce();
  expect(Object.fromEntries(new URL(api.mock.calls[0][0].url).searchParams)).toEqual({
    type: "all", category: "science", sources: "news,social", interests: "technology",
  });
  expect(document.documentElement.dataset.theme).toBe("light");
  expect(writes).not.toHaveBeenCalled();
});

it("restores and removes a bookmark across provider remounts without network requests", () => {
  const item = sampleFeed[0];
  const first = render(<StoreProvider><ContentCard item={item} /></StoreProvider>);
  fireEvent.click(bookmark(item.title));
  first.unmount();
  const second = render(<StoreProvider><FavoritesPage /></StoreProvider>);
  fireEvent.click(bookmark(item.title));
  second.unmount();
  render(<StoreProvider><FavoritesPage /></StoreProvider>);
  expect(screen.getByText("No favorites yet")).toBeVisible();
  expect(api).not.toHaveBeenCalled();
});

it("shows a nonblocking warning and starts the default feed when storage is blocked", async () => {
  vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => { throw new Error(); });
  renderFeed();
  await screen.findAllByRole("article");
  expect(screen.getByText(/Browser saving is unavailable/)).toBeVisible();
  expect(api).toHaveBeenCalledOnce();
  fireEvent.click(bookmark(sampleFeed[0].title));
  expect(bookmark(sampleFeed[0].title)).toHaveAttribute("aria-pressed", "true");
});

it("renders a deterministic Favorites placeholder on the server without touching storage", () => {
  const read = vi.spyOn(Storage.prototype, "getItem");
  const html = renderToString(<StoreProvider><FavoritesPage /></StoreProvider>);
  expect(html).toContain("Loading favorites");
  expect(html).not.toContain("No favorites yet");
  expect(read).not.toHaveBeenCalled();
});

it("hydrates a Suspense boundary with the original provider snapshot before showing restored selections", async () => {
  const snapshots: unknown[] = [];
  function Probe() {
    const context = useContext(ReactReduxContext);
    useLayoutEffect(() => {
      snapshots.push(context?.getServerState?.());
    });
    return <><Navigation /><Interests /></>;
  }
  const tree = <StrictMode><StoreProvider><Suspense><Probe /></Suspense></StoreProvider></StrictMode>;
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(tree);
  expect(container).toHaveTextContent("0 saved");
  expect(container).toHaveTextContent("7 of 7 selected");
  const raw = JSON.stringify({ version: 1, preferences: { selectedInterests: [] },
    favorites: [{ item: first, savedAt: "2026-01-01T00:00:00.000Z" }] });
  localStorage.setItem(storageKey, raw);
  const errors = vi.fn();
  const view = render(tree, { container, hydrate: true, onRecoverableError: errors });
  await screen.findByText("1 saved");
  expect(container).toHaveTextContent("0 of 7 selected");
  fireEvent.click(screen.getByText("Technology and AI"));
  expect(container).toHaveTextContent("1 of 7 selected");
  expect(errors).not.toHaveBeenCalled();
  expect(snapshots[0]).toMatchObject({ favorites: { ids: [] }, preferences: makeStore().getState().preferences });
  view.rerender(<StrictMode><StoreProvider><Suspense><Probe /></Suspense></StoreProvider></StrictMode>);
  expect(snapshots.length).toBeGreaterThan(1);
  expect(snapshots.every(snapshot => snapshot === snapshots[0])).toBe(true);
  view.rerender(<StoreProvider><Probe /></StoreProvider>);
  expect(snapshots.at(-1)).not.toBe(snapshots[0]);

});

it("returns keyboard focus to Done on reset while editing", async () => {
  const user = userEvent.setup();
  api.mockResolvedValueOnce(page([first, second, social]));
  renderFeed();
  await user.click(await screen.findByText("Customize order"));
  await user.click(screen.getByLabelText(`Move earlier: ${social.title}`));
  screen.getByText("Reset order").focus();
  await user.keyboard("{Enter}");
  expect(screen.getByText("Done")).toHaveFocus();
  expect(screen.getByText("Recommended order restored.")).toHaveAttribute("aria-live", "polite");
});

it("keeps keyboard focus through a pending continuation and focuses the total at the end", async () => {
  const user = userEvent.setup();
  let finish!: (response: Response) => void;
  api.mockResolvedValueOnce(page([first], "next"))
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }))
    .mockResolvedValueOnce(page([social]));
  renderFeed();
  await screen.findByText(first.title);
  act(() => loadMore().focus());
  await user.keyboard("{Enter}");
  const pending = await screen.findByRole("button", { name: "Loading more…" });
  expect(pending).toHaveFocus();
  expect(pending).toHaveAttribute("aria-disabled", "true");
  await user.keyboard("{Enter}");
  expect(api).toHaveBeenCalledTimes(2);
  finish(page([second], "last"));
  await screen.findByText(second.title);
  expect(loadMore()).toHaveFocus();
  await user.keyboard("{Enter}");
  expect(await screen.findByText("3 items")).toHaveFocus();
});

it("leaves focus alone when the user moves away during manual pagination", async () => {
  let finish!: (response: Response) => void;
  api.mockResolvedValueOnce(page([first], "next"))
    .mockReturnValueOnce(new Promise(resolve => { finish = resolve; }));
  renderFeed();
  await screen.findByText(first.title);
  act(() => loadMore().focus());
  fireEvent.click(loadMore());
  await screen.findByText("Loading more…", { selector: "button" });
  act(() => bookmark(first.title).focus());
  finish(page([second]));
  await screen.findByText(second.title);
  expect(bookmark(first.title)).toHaveFocus();
});

it("explains incompatible bookmarks without showing a successful save", () => {
  const movie = { ...sampleFeed[2], description: "x".repeat(16385) };
  render(<StoreProvider><ContentCard item={movie} /></StoreProvider>);
  fireEvent.click(bookmark(movie.title));
  expect(screen.getByRole("alert")).toHaveTextContent("Try another item");
  expect(bookmark(movie.title)).toHaveAttribute("aria-pressed", "false");
  expect(localStorage.getItem(storageKey)).toBeNull();
});

it("hydrates the personalized feed once with restored interests under Strict Mode", async () => {
  const tree = <StrictMode><StoreProvider><Suspense><FeedPage /></Suspense></StoreProvider></StrictMode>;
  const container = document.body.appendChild(document.createElement("div"));
  container.innerHTML = renderToString(tree);
  localStorage.setItem(storageKey, JSON.stringify({ version: 1, preferences: {
    preferredNewsCategory: "business", selectedInterests: ["Science and Innovation"],
  } }));
  const errors = vi.fn();
  const reads = vi.spyOn(Storage.prototype, "getItem");
  const writes = vi.spyOn(Storage.prototype, "setItem");
  render(tree, { container, hydrate: true, onRecoverableError: errors });
  await screen.findAllByRole("article");
  expect(errors).not.toHaveBeenCalled();
  expect(reads).toHaveBeenCalledOnce();
  expect(writes).not.toHaveBeenCalled();
  expect(api).toHaveBeenCalledOnce();
  expect(new URL(api.mock.calls[0][0].url).search).toBe("?type=all&category=business&interests=science");
});

it("focuses the feed list when reset removes the only ordering control", async () => {
  const context = orderKey({ type: "all", category: "technology" });
  localStorage.setItem(storageKey, JSON.stringify({ version: 1, ordering: [[context, ["later", social.id]]] }));
  api.mockResolvedValueOnce(page([social]));
  renderFeed();
  (await screen.findByText("Reset order")).focus();
  await userEvent.setup().keyboard("{Enter}");
  expect(screen.getByRole("list", { name: "Feed cards" })).toHaveFocus();
  expect(JSON.parse(localStorage.getItem(storageKey)!).ordering).toEqual([]);
});
