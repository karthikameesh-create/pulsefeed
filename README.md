# PulseFeed

PulseFeed is a personalized content intelligence dashboard in development. Its goal is to bring news, movie recommendations, and social posts into one customizable feed.

Built by Ameesh Karthik for the Software Development Engineer internship assignment at PGAGI Consultancy Pvt. Ltd.

## Continuous integration

[GitHub Actions](.github/workflows/ci.yml) runs on pushes to `main`, pull requests targeting `main`, and manual dispatch. On Ubuntu with Node.js 24, it runs `npm ci`, lint, type checking, and Vitest. It then installs Chromium and its system dependencies and runs `npm run test:e2e:prod` to build once and test the production app.

CI disables live news and leaves both API credentials empty. Playwright intercepts API requests, so no repository secrets are needed. Failed browser runs retain the HTML report, screenshots, and traces for seven days.

## Phase 6A.2 production browser checks

Vitest covers units, providers and dashboard integration. Playwright exercises the built React application in Chromium with controlled API responses. Use Node 24 and a POSIX shell (including WSL) with Chromium's system libraries available.

```sh
npm ci
npx playwright install chromium
npx playwright --version
npx playwright test --list
npm run test:e2e:prod
```

The project already includes the development dependency added with `npm install -D @playwright/test`. The production command builds once and runs the suite. For a separate build use `NEWS_API_KEY= TMDB_READ_ACCESS_TOKEN= npm run build`. Rebuild after application changes. With that build in place:

| Command | Purpose |
| --- | --- |
| `npm run test:e2e` | Run headless against the existing build |
| `npm run test:e2e:headed` | Watch Chromium with a graphical display |
| `npm run test:e2e:ui` | Debug interactively in Playwright UI |
| `npm run test:e2e:report` | Serve the latest HTML report locally |

Playwright starts `next start` on `http://127.0.0.1:3100`, waits up to 45 seconds for readiness and stops it after the run. Free that port first. Reuse is disabled and port 3000 stays separate. Two workers allow spec files to run concurrently while limiting WSL resource use. Each test has 30 seconds, zero retries and a fresh browser context with independent storage, handlers and request history.

Both the production command's build and the managed server explicitly set NEWS_API_KEY and TMDB_READ_ACCESS_TOKEN to empty strings. Process values take precedence over Next.js environment files. No provider setup is needed. Production NewsAPI restrictions remain in force. Successful news is synthetic browser data.

The automatic fixture in `e2e/support/test.ts` installs context routing before navigation. Service workers are blocked. Only dashboard routes and local framework assets, icons and artwork pass through. Unknown requests, external origins, invalid API queries and mismatched or unissued cursors fail the test. The two pages in `e2e/fixtures/content.ts` start with featured news and use image fallbacks. For partial ordering use IDs such as `movie-0` and `movie-2` from different pages. Search matches titles case-insensitively (try `harbor`). Feed source filters select records. Categories and interests are checked and recorded without reproducing provider ranking. Trending groups records by provider.

Set `api.scenarios["/api/feed"]` to `partial`, `disabled`, `failure` or `failedContinuation`, then back to `success` before retry. Set `api.delays["/api/feed"]` in milliseconds for controlled latency. Search supports the same modes and Trending supports the non-pagination modes. Filter `api.requests` by path for counts and query assertions. Use synthetic search terms. Diagnostics include no request headers in this log.

The terminal lists results. On failure inspect the HTML report's screenshot, trace and browser diagnostics. Open the trace there or use `npx playwright show-trace path/to/trace.zip`. Traces include DOM snapshots and network activity, so keep them local. Video is off to limit storage. Uncaught page errors, console errors and hydration warnings including React #418 fail the case. Only a Chromium resource error matching a deliberately mocked 503 URL is exempt.

Four smoke cases cover initial feed counts and unique headings, category requests and return to All, all four dashboard links, and the mobile drawer with document width checks at 390×844. Four direct loads of `/`, `/settings`, `/favorites` and `/trending` seed a schema-validated version-one record before navigation. Each checks light theme and the saved count. The route checks cover restored preferences, the saved movie, independent Trending content and exactly one initial feed query with science, news and social, and no interests parameter.

**Phase 6A.2 evidence** — Vitest passed 258 tests in 14 files. Playwright discovered 30 Chromium tests across eight files, including the eight original checks. The Turbopack production build passed. All 30 passed in 21.0 seconds and again in 21.9 seconds with two workers, zero retries and no skips. Neither run reported unexpected requests, browser errors or hydration failures. Two runs provide a basic repeatability check only. Run `npm run test:e2e:prod` to build and test, then `npm run test:e2e` to repeat against the same build.

- Settings tests check source locking, interests, category, effective requests, explicit browsing and reset without losing bookmarks or saved order. Theme checks cover Light, Dark, persisted System, live scheme changes and feed cache reuse.
- Search tests control the 400 ms debounce, verify normalized requests, release a delayed News response after Movies renders, and exercise cross-route Enter, empty results, Clear and Escape.
- Favorites tests save from For You and Trending, filter, reload and remove with focus recovery. Storage regressions cover malformed JSON, future versions and a runtime movie with a 16,385-character description that must leave existing bookmarks and subsequent saves intact.
- Native Chromium handle dragging and keyboard moves check exact order, pinned news, bookmark identity, boundaries, announcements and both reset focus targets. Two-page edits preserve unavailable IDs through partial restoration, another reload and reset.
- Wheel scrolling exercises IntersectionObserver. Manual loading checks terminal count focus, failed-cursor retry and cancellation of focus transfer. Mock responses cover disabled news, total outage and TMDB recovery with a repeated headline. Per-endpoint promise gates control pending responses without sleeps.
- Reduced-motion checks cover navigation, keyboard customization, card entry animation and document width at 320, 390, 768 and 1440 px.

Remaining QA includes other engines, physical touch, assistive technology, first paint, longer content and live integration under permitted provider conditions. These checks do not certify accessibility or assignment compliance. CI, licensing review, quota safeguards, deployment, final assignment review and demo preparation remain open.

**Phase 6A.1 evidence** — Playwright 1.66.0 discovered eight tests and executed all eight against a clean Next.js 16.5.1 Turbopack production build. All eight passed with no retries. The first launch failed before assertions because Ubuntu lacked libnspr4, libnss3 and libasound2t64. The successful runs used temporary extracted libraries via LD_LIBRARY_PATH without installing OS packages. On a minimal WSL image, make those libraries available before running Chromium.

## Phase 5A feed ordering

**Customize order** applies to loaded For You cards in All, News, Movies and Social. A leading news story in the original unique results stays featured outside the grid. Search keeps relevance order, Trending keeps provider rankings and Favorites stays newest first.

Drag a handle to another card to take its position, or use the labeled Move earlier and Move later buttons with a keyboard or touch. The buttons retain focus on the moved card and a polite live region announces its new position. **Done** closes the controls. **Reset order** restores recommendations for this view alone. React DnD 16.0.1 uses the HTML5 backend for customization. Native touch dragging and keyboard dragging are unsupported.

The Redux `ordering.orders` map stores stable ID lists for up to 24 views, evicting the least recently edited view first. Keys use canonical `feedArgs` fields (filter, effective news category, sources and interests). Theme and cursors are excluded. Phase 5C restores saved orders across refreshes when browser storage is available. Above 2,000 ordinary cards, editing pauses and every card remains visible.

The grid reads deduplicated pages without changing RTK Query. It skips unavailable saved IDs and appends unsaved cards in provider order. A valid drop or button press resolves current IDs and commits once. Hover and cancellation write nothing. Manual Load more and retries remain available during customization. Automatic loading resumes after Done with a fresh scroll and the existing pagination guards.

## Phase 5B motion and card layout

Framer Motion 15.0.2 animates changes to the saved ID list with a 270 ms position transition. Each keyed list item stays mounted across Customize, Done and Reset. React DnD registers the handle, row preview and drop target only while editing. Hover changes the outline without moving cards. The grid leaves the pagination button outside the animation.

New articles enter over 200 ms with a 4 px rise and a slight fade. Button colors and the bookmark icon respond over 140 ms. Reduced motion disables these effects and makes subsequent order changes immediate, including after a system preference change. Cards stretch within each row and align metadata without clipping headlines or posts.

At Phase 5B, all 227 tests across 13 files passed, along with ESLint and TypeScript. An isolated Chromium grid with fixture data showed native drag highlighting, drop and reset transitions, keyboard focus with reduced motion, and no horizontal overflow at 320, 390, 768 and 1300 px. The full dashboard still needs browser and assistive technology checks. Repeat drag, cancel, keyboard moves, reset and Load more in both themes with reduced motion on and off. Verify focus, announcements, stable posters and request counts.

The developer verified the Phase 5B external production build.

## Phase 5C browser persistence

Each root provider creates an independent Redux store with deterministic defaults. It captures the initial state once and passes it to React Redux as `serverState` for the provider’s lifetime. Descendants that hydrate after restoration still read the server defaults during hydration, then subscribe to live Redux state. Server rendering and initial hydration show the feed skeleton and a Favorites loading message. A client layout effect reads `pulsefeed:state` from localStorage and dispatches one validated restoration action before subscribing. Only the ordinary feed waits for readiness via RTK Query’s `skipToken`. Search and Trending stay independent. The theme effect then applies Dark, Light or the current system preference and cleans up its media listener. The dark server page can appear before hydration. There is no inline script or hydration suppression.

Version 1 stores only these fields alongside `version: 1`.

| Field | Format and recovery |
| --- | --- |
| `preferences` | Theme, enabled types, selected interests and preferred news category. Invalid fields use Redux defaults. Lists deduplicate in registry order. Empty interests are valid. Empty types restore all types. |
| `favorites` | Up to 500 `{ item, savedAt }` snapshots. The entity adapter rebuilds newest-first order with ascending ID ties and original UTC milliseconds. No provider call is needed. Zod checks news, movie and simulated social fields, including sample flags, tags, dates, scores and engagement. Unsafe links and unapproved images are omitted. Existing local art, TMDB poster rules and fallback rendering apply. |
| `ordering` | Up to 24 `[context, ids]` pairs in edit order, oldest first. Keys must round-trip through `feedArgs` and `orderKey`. Each list holds 1–2,000 unique IDs. Stale IDs are skipped and new cards append in provider order. |

Zod strips unknown fields. Search, navigation, API caches, cursors, loading and error state, customization, drag state and credentials are excluded. Missing or malformed JSON uses defaults. Invalid records are skipped independently, the first valid duplicate wins and an over-count collection recovers as empty. Labels and IDs allow 512 characters, titles and images 2,048, links 4,096, descriptions 16,384 and tags 64 per item. Empty provider descriptions are valid.

The 1,000,000 UTF-16 code unit ceiling bounds synchronous parsing and writing to roughly 2 MB of string data while allowing hundreds of typical cards. Browser quotas vary. Oversized input, an unsupported version or denied initial access disables saving for the tab and displays a warning. The original value stays intact. There is no startup rewrite. A later edit can replace malformed data with a valid snapshot.

The subscription compares three slice references and synchronously saves changed snapshots without a debounce. Cleanup unsubscribes and Strict Mode reconnects without another restore. Failed validation, serialization, size or quota checks leave Redux and the previous stored snapshot intact. A warning remains until a successful relevant edit. Reset defaults affects preferences alone. Reset order removes one view. Removing a bookmark updates the next snapshot immediately.

Storage is local to the browser profile and origin, readable by same-origin JavaScript and unsuitable for secrets. Refreshes and ordinary restarts retain successful saves while site data remains available. Devices do not sync. Open tabs have independent memory and later writes can replace earlier snapshots without merging.

### Phase 5D.2 reliability corrections

- A reorder fills the saved positions of visible cards in the new sequence, leaving temporarily unavailable IDs in place. Extra visible IDs append in their edited order. Editing B A to A B after a partial restore of D C B A saves D C A B. If the merged list exceeds 2,000 IDs, visible IDs take priority and the earliest unavailable IDs fill the remaining space.
- Reset clears the entire active order. After the update, focus moves to Done during customization, Customize order otherwise, or the feed list if neither button remains.
- Manual feed and search pagination keeps a focused Load more button focusable but inactive while pending. Focus stays on Load more or Retry, then moves to the loaded count when the button disappears. Moving away or changing context cancels the transfer. Automatic loading never requests focus.
- Bookmark additions use the durable Zod contract, including optional URL sanitization. Invalid records, additions beyond 500 favorites and additions that cannot fit the complete validated snapshot are rejected with guidance. No favorite is evicted. Duplicates keep the original timestamp and removal remains available at capacity. Browser quota and access failures still allow valid changes in memory and show the storage warning.
- Whole-snapshot validation and writing remain synchronous. Bookmark admission also checks the prospective envelope. Near-limit performance measurement and cross-tab conflict handling remain deferred.

**Verification** — 258 tests across 14 files passed, including React hydration in jsdom, Strict Mode request counts, focus recovery and storage failures. ESLint and TypeScript passed. The Phase 5D.2 Turbopack build was blocked when the CSS worker could not bind a port. Repeat a clean production build and check Chromium with local fixtures. Reload For You, Settings and Favorites with saved bookmarks and empty or customized interests, check for React #418 and verify the first request. Confirm keyboard focus and announcements, restart persistence, dragging, reduced motion and responsive layouts in the browser. jsdom cannot establish production hydration or accessibility conformance.

GitHub Actions CI remains open. Release work includes deployment quota protection, Vercel deployment, final documentation, assignment review and the demo.

## Stack

Next.js 16 App Router with Turbopack, Cache Components, and Partial Prefetching. React 19, strict TypeScript 5, Tailwind CSS 4, and Geist power the UI. Redux Toolkit, React Redux, and RTK Query provide the state and data foundations. ESLint, Vitest, React Testing Library, and jsdom support local validation.

The dashboard uses `next/font/local` to load the bundled Geist Latin variable WOFF2 (`src/app/fonts/geist-latin.woff2`, weights 100–900) through `--font-geist-sans`. The SIL Open Font License 1.1 is included in `src/app/fonts/OFL.txt`. Builds require no Google Fonts download.

## Local development

Use Node.js 24.19.0 and npm 11.17.0, the versions used for this phase.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) to explore the dashboard.

The social feed and automated tests require no API credentials. For local provider calls, set `NEWS_API_KEY` and `TMDB_READ_ACCESS_TOKEN` in Git-ignored `.env.local` using the names in `.env.example`. Keep both server-only, without a `NEXT_PUBLIC_` prefix. Each enabled remote provider checks its own credential at call time and returns `missing_configuration` if absent. Other providers remain available. A key alone leaves feed news disabled. Set `FEED_NEWS_SOURCE=newsapi` for local development and restart the dev server. Production feed requests keep NewsAPI disabled.

## Commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | Create a production build |
| `npm run start` | Serve the production build |
| `npm run lint` | Run the ESLint CLI |
| `npm run typecheck` | Generate Next.js route types and check TypeScript without emitting JavaScript |
| `npm run test` | Run the Vitest suite once |
| `npm run test:watch` | Run Vitest in watch mode |

## Architecture

| Path | Responsibility |
| --- | --- |
| `src/app` | Dashboard routes, layouts, API handlers, metadata, local fonts and global styles |
| `src/components` | Dashboard navigation, page layout, content cards, and reusable UI states |
| `src/features` | Personalized feed, search, browser-local Favorites, Trending, preferences, Settings and test fixtures |
| `public/art` | Original SVG story illustrations and movie posters |
| `src/store` | Store factory, client provider, and typed hooks |
| `src/services` | RTK Query infinite feed and search endpoints and the Trending query |
| `src/server` | Provider policies, normalization, aggregation, ranking, cursor validation and process-local caches |
| `src/lib` | Shared utilities such as class merging |
| `src/types` | Normalized content, feed, search and Trending response types |
| `tests` | Unit and integration tests |
| `docs` | Assignment documentation |

## Dashboard routes

| Route | Current behavior |
| --- | --- |
| `/` | API feed and search results with content filters and cursor pagination |
| `/trending` | Recent headlines, weekly movies and simulated discussions |
| `/favorites` | Browser-local bookmarks with category filters and removal |
| `/settings` | Content types, interests, headline category, appearance and reset controls |

Trending uses the shared content cards and bookmark controls. Existing saved fixtures retain their sample labels.

Favorites and custom orders use [browser persistence](#phase-5c-browser-persistence). See the [assignment requirements tracker](docs/requirements.md).

## Phase 3A server providers

Server code can import the following functions from `src/server/providers`.

| Module and function | Inputs and paging |
| --- | --- |
| `news.ts` · `getHeadlines` | Requests English-language headlines from NewsAPI v2 with a validated category (default technology). Results may include other languages. Page size 1–100, default 10. PulseFeed limits starting offsets to the first 100 results. IDs hash the original article URL. |
| `tmdb.ts` · `getPopularMovies` | TMDB v3 popular movies or genre discovery in en-US. TMDB sets page size. Preserve reported total pages and results even when they exceed the [500-page limit](https://developer.themoviedb.org/docs/errors). IDs use movie numbers. |
| `social.ts` · `getSocialPosts` | 60 original simulated posts with fictional handles and fixed slug IDs. Pages 1–1000, size 1–20, default 6. Pages beyond the dataset return an empty list. |

PulseFeed accepts NewsAPI requests when the zero-based starting offset `(page - 1) * pageSize` is below 100. This application safeguard does not imply a universal NewsAPI restriction. The final accepted request may extend beyond position 100. With a page size of 30, page 4 requests positions 91–120 and ends continuation. PulseFeed rejects page 5 locally.

All pages start at 1. Zod validates inputs before I/O. The shared HTTP helper uses native fetch with an eight-second timeout, no persistent cache, redirects or retries. NewsAPI uses the X-Api-Key header. TMDB sends the read access token in the `Authorization: Bearer <token>` header. Keep authentication headers out of logs and traces.

Each result includes provider identity and an `ok` discriminator. Success carries typed ContentItem variants and pagination. The feed follows each provider’s nullable `nextPage` independently. Reported totals and request limits determine continuation even on short pages. Empty arrays succeed with reported totals intact and `nextPage: null`. Invalid envelopes and nonempty pages containing only malformed records fail. Popular, discovery, search and weekly TMDB results exclude validated records with `adult: true`. False or missing flags are accepted. A page filtered to zero items retains upstream totals and any native next page for manual continuation. Mixed pages retain valid records, deduplicated by ID. Missing descriptions become empty strings. Missing dates and unavailable scores remain unset. Failures carry only a controlled error code alongside identity and status.

For non-2xx NewsAPI responses, recognized codes in validated error envelopes take priority over HTTP status. PulseFeed maps `maximumResultsReached` to `invalid_input` and `apiKeyExhausted` to `rate_limit`. Malformed or unknown errors fall back to HTTP status. The eight-second timeout covers headers and body reads.

### Verification and deployment

Earlier manual checks returned HTTP 200 for NewsAPI and TMDB v3 API-key authentication. NewsAPI returned four technology articles for a requested five and reported 38 results. TMDB popular page 1 returned movie titles and reported 20,001 results. Later live checks verified TMDB Bearer authentication before Phase 4F.2. Automated tests mock remote calls. The provider tests cover normalization, authentication, pagination, configuration, malformed data, error isolation and simulated content. Vitest maps the server-only marker to Next’s bundled empty module because it runs outside Next’s resolver.

The [NewsAPI Developer plan](https://newsapi.org/pricing) is for development and testing only. Use demo or disabled for staging and production.

Phase 6B.2 completed [TMDB attribution](https://developer.themoviedb.org/docs/faq) in Settings → About & Credits. The required notice appears alongside the official logo, which opens TMDB in a new tab.

## Manual browser checks

Run `npm run dev`, then open [localhost:3000](http://localhost:3000) in a browser.

1. Visit all four routes. Check that the browser title matches the route label followed by ` | PulseFeed`. Check the active navigation link, page heading, and browser Back behavior.
2. On the feed, select News, Movies, Social, and All content. Confirm requests match the selected filter and the count matches visible cards. Check Social loads six posts per page and stops after ten pages (60 unique posts). Switch away and back to verify cached pages. Block a continuation and retry after unblocking it.
3. Test at widths of 1440, 1280, 1024, 768, 375, and 320 pixels. Check for horizontal scrolling, overlapping controls, and clipped titles. Confirm three, two, and one-column layouts at their respective widths.
4. Below 1024 pixels, open the menu with the keyboard. Confirm focus starts on Close navigation, Tab stays within the drawer, and the background cannot be clicked. Press Escape, use the close button, and select a route in separate passes. Check that focus returns to the trigger after dismissal. Reopen the drawer and widen the viewport to desktop size. Confirm the drawer closes and the active sidebar link receives focus.
5. Tab to the skip link and activate it. Check focus reaches the main landmark and the filters are keyboard-operable. Submit a search from Settings, check the results on the main route, then press Escape in the search box to return to the feed.
   In Settings, use the keyboard to leave one type enabled, clear interests and change the headline category. Check that labels wrap and no feed request starts. Try System while changing the device theme. Navigate away and back, then test Reset defaults and refresh.
6. Block an illustrated card’s local image request in browser developer tools and reload. Confirm fallback artwork appears and the title and metadata remain available.

## Phase 3B unified feed

`GET /api/feed` returns normalized `ContentItem` variants using the shared `FeedResponse` contract in `src/types/feed.ts`. All responses use `Cache-Control: private, no-store`. Next.js reads the request URL at runtime on the default Node.js runtime. No provider runs at module initialization.

| Optional parameter | Accepted values |
| --- | --- |
| `type` | `all` (default), `news`, `movie`, `social` |
| `category` | `technology` (default), `business`, `entertainment`, `general`, `health`, `science`, `sports`. Only affects news results. Always validated and bound to the cursor. |
| `sources` | All content only. Comma-separated subset of `news,movie,social`. Defaults to all. |
| `interests` | All content only. Comma-separated subset of `technology,programming,career,movies,science,business,lifestyle`. Omission or the full set gives broad results. |
| `cursor` | Previous `nextCursor` with the same effective filters. Omit to start. |

Unknown, duplicate, empty or invalid parameters return HTTP 400 before provider calls. Lists reject duplicate entries. The serialized query is limited to 512 characters. Clients cannot set page sizes. News uses 10 articles, TMDB controls its own size and social uses six posts. A full first page with 20 movies contains 36 items.

### News policy and local checks

Set server-only `FEED_NEWS_SOURCE` and restart the server. Feed, Search and Trending share the same policy.

- `disabled`, unset or unrecognized values disable news. Selected news reports `disabled` without reading credentials or making requests.
- `demo` works locally and in production without a key. The 21 fictional stories cover seven categories, three each. Cards keep the “Demo news · Fictional” label in Favorites and have no external destination.
- `newsapi` requires local development (`NODE_ENV=development`) and `NEWS_API_KEY`. Production blocks it even with a key. Live failures never trigger demo substitution.

Feed and Search report the effective `newsMode` as `disabled`, `demo` or `newsapi`. The existing `newsapi` provider slot carries either enabled mode for compatibility.

Run `npm run dev` and use these offline provider checks in another terminal.

```sh
feed=http://localhost:3000/api/feed
curl -i "$feed?type=social"
cursor=$(curl -fsS "$feed?type=social" | node -p 'JSON.parse(require("fs").readFileSync(0,"utf8")).nextCursor')
curl -iG "$feed" --data-urlencode type=social --data-urlencode "cursor=$cursor"
curl -i "$feed?type=news&type=movie"
```

For optional live checks, restart with `FEED_NEWS_SOURCE=newsapi npm run dev`. These commands may consume provider quota.

```sh
curl -i 'http://localhost:3000/api/feed'
curl -i 'http://localhost:3000/api/feed?type=news&category=science'
curl -i 'http://localhost:3000/api/feed?type=movie'
```

### Responses and pagination

Example HTTP 200 after social exhaustion with news disabled

```json
{
  "status": "success", "newsMode": "disabled",
  "providers": {"newsapi":{"status":"excluded"},"tmdb":{"status":"excluded"},"social":{"status":"exhausted"}},
  "items": [],
  "hasMore": false, "nextCursor": null
}
```

Example HTTP 200 when news fails, movies succeed with an empty final page and social was already exhausted

```json
{
  "status": "partial", "newsMode": "newsapi",
  "providers": {"newsapi":{"status":"failed","error":"rate_limit"},"tmdb":{"status":"success"},"social":{"status":"exhausted"}},
  "items": [], "hasMore": true,
  "nextCursor": "eyJ2IjoxLCJ0eXBlIjoiYWxsIiwiY2F0ZWdvcnkiOiJ0ZWNobm9sb2d5IiwibmV3c2FwaSI6MSwidG1kYiI6bnVsbCwic29jaWFsIjpudWxsfQ"
}
```

Selected active providers run concurrently with independent exception handling. Each round takes one item from news, movies and social in that order, skipping missing positions. First occurrence of each ID wins within the response. The dashboard merges and deduplicates across pages because upstream lists can change.

The version 1 cursor contains the effective type, category, optional canonical sources and interests, and three independent page numbers or nulls. It is canonical base64url JSON up to 256 characters, encoded without encryption or a signature. Treat it as opaque. Clients can construct valid states. The server checks structure, filters and page limits (news 1–10, TMDB 1–500, social 1–1000). Excluded providers must have null pages. Successful providers advance using their own next page. A final page reports success on receipt and exhausted on subsequent requests. Exhausted and excluded sources are skipped.

Temporary failures keep their positions for manual recovery. Disabled news remains disclosed and is skipped. It cannot create a continuation by itself. With only News and Social selected and news disabled, the tenth social page ends with `hasMore: false` and `nextCursor: null`. All active providers failing yields `{"status":"error","error":"unavailable","hasMore":false,"nextCursor":null}` plus providers and newsMode. Retry the same input manually after recovery. All exhausted yields an empty 200 with no cursor. HTTP 400 and 500 use `{"status":"error","error":"invalid_request"}` and `{"status":"error","error":"internal"}` respectively.

### Cache and evidence

One process-local FIFO cache holds up to 128 successful normalized remote pages. News expires after five minutes and TMDB after fifteen, measured from completion. Expired values are discarded on access or eviction. Keys include source, endpoint version, language, page and applicable category and size. Identical pending requests share a promise until settlement. The validated key space limits pending keys to 70 news and 2,000 movie requests across four genre combinations. Social, failures and aggregate responses are uncached. Cold starts, separate workers, Vercel instances and regions can have independent caches.

**Before public deployment**

Successful page caching and request coalescing reduce ordinary upstream traffic. Each serverless instance has its own cache. Failures are uncached, so repeated failures can generate additional requests. There is no global provider quota enforcement. Evaluate deployment-level rate protection for the public feed endpoint before release.

Phase 3B passed 109 tests across seven files, including 70 existing tests and 39 new tests. Remote calls were mocked. Local social pagination was exercised through the handler.

## Phase 3C dashboard

For You subscribes to `contentApi.useGetFeedInfiniteQuery` in the existing Redux store (`pulseFeedApi`). Only the active argument’s `currentData` renders. RTK Query keys pages by the selected type, effective headline category, sources and interests, retains them for 120 seconds after the last subscriber leaves and restores them on return. There is no polling, focus refresh, automatic retry or second copy in Redux. This in-memory cache is independent of HTTP no-store and server provider caching.

The first GET omits the cursor. Load more passes through the exact next cursor when hasMore is true and the cursor is present and unused. By default the grid preserves server and page order, keeping the first item per ID. Only a leading news article becomes featured. NewsAPI headlines and TMDB movies depend on provider availability. Social posts are simulated.

After a successful page or a partial page affected only by disabled news adds unique items, a fresh window scroll arms an IntersectionObserver on Load more. One intersection disconnects it and requests one page. Pending requests, errors, temporary provider failures, empty pages and duplicate-only pages suspend automatic loading. Filter changes and unmounts clean up observation. Manual continuation can resume progress when the cursor remains valid. The opaque cursor may cover only unavailable sources, so a manual request can still return 503.

Initial skeletons give way to cards, an empty state or a controlled error. Feed and search show genuine empty states only after terminal success with no visible items. Partial results identify unavailable sources even when there are no cards. Continuation errors keep existing cards and retry the same cursor. A disabled-only 503 explains configuration and suppresses retry. Raw errors stay out of the UI.

For partial results, **Load more and retry sources** continues the active filter with its existing cursor. Successful sources can advance while failed sources retry their retained pages. The latest response replaces the warning. Switching filters keeps their caches independent. Disabled news is identified separately. A disabled-only partial page retains ordinary Load more when pagination is possible. Without a usable cursor, the dashboard keeps existing results and offers no continuation.

News without approved artwork uses a full-width featured story or a compact standard card. Only explicitly associated, allowlisted local illustrations appear. Publisher images are never requested. Lazy movie posters require HTTPS on `image.tmdb.org/t/p/w500/` with one raster filename. Only the extension is case-insensitive. Next image optimization restricts the origin and path depth and excludes queries and redirects. Missing, unsupported and failed posters use fixed-frame local icons.

## Phase 3D.2 validation

The developer verified live NewsAPI integration (ten articles through the route) and reported browser checks. Social pagination and partial-failure behavior were verified. The pre-correction baseline passed lint, type checking, 121 tests across seven files and a clean production build with dynamic `/api/feed` and static dashboard routes.

Phase 3D.2 passed 128 tests across seven files with mocked HTTP. At that milestone, browser checks and a fresh build were pending and network access blocked TMDB Bearer verification. Public endpoint quota protection and the full original assignment cross-check remain open. Preview routes do not complete Phase 4–8 functionality.

## Phase 3E community feed

The server-only dataset contains 60 simulated posts from 18 fictional profiles. Each default page mixes interests. Technology and AI has 12 posts, Programming and Development and Career and Education have 10 each, Movies and Entertainment and Science and Innovation have eight each, and Business and Startups and Lifestyle and Design have six each.

Fixed ISO timestamps, author identities, categories, tags and simulated likes, comments and shares are available for personalization, search and Trending. The counts are read-only. No social service, credentials or network requests are involved.

Lint, type checking, 131 tests across seven files and Git whitespace checks passed. The developer reported a clean Phase 3D.2 build and working providers in development. The developer subsequently verified a clean Phase 3E build. Browser checks remain pending.

## Phase 4A settings

Settings updates the existing Redux `preferences` slice immediately. The root provider retains choices across dashboard navigation during the active session. A new store starts with these defaults before restoration.

| Field | Default | Behavior |
| --- | --- | --- |
| `enabledContentTypes` | `news`, `movie`, `social` | Checkboxes and the reducer keep at least one enabled. All content includes enabled sources. |
| `selectedInterests` | All seven social categories | Toggle chips to change the count. All or none keeps the feed broad. |
| `preferredNewsCategory` | `technology` | Choose business, entertainment, general, health, science, sports or technology from the same list used by NewsAPI request validation. |
| `theme` | `dark` | Light and Dark apply across the app. System follows device color scheme changes while selected. |

Reset defaults restores only these fields and applies Dark immediately. Cached feeds stay intact. Settings itself makes no feed requests. The active feed subscribes to the effective choices.

## Phase 4B personalized feed

**All content** is For You. Redux selectors supply the active sources, interests and headline category to the existing infinite query. For example, `/api/feed?type=all&category=science&sources=news,social&interests=science,programming` requests science headlines and local posts. Excluded sources receive no calls or failure warnings. The News tab still requests the preferred category, Movies opens the popular list and Social opens the original editorial order. All three remain accessible independently of Settings. NewsAPI still requires development mode and `FEED_NEWS_SOURCE=newsapi`.

The client and route normalize lists in registry order. Clearing interests omits the parameter, as does selecting all seven. The client uses the default category when news is absent so changes to unrelated settings or theme cannot split the cache. The server binds every supplied category and both canonical lists to the unsigned v1 cursor. Broad cursors retain their previous encoding. Mismatched continuations return 400. Treat preferences in URLs and cursors as visible to request logs.

- **Movies** use TMDB v3 `discover/movie` sorted by descending popularity. Technology and AI maps to Science Fiction (878). Science and Innovation and Career and Education map to Documentary (99) for science and educational material. Combined genres use OR (`99|878`). Other topics add no genre constraint. Broad selections and selections without a mapping use `movie/popular`. The remote cache separates mode and ordered genre IDs. News keys retain category isolation. Ranking runs on copies after cache lookup.
- **Relevance** adds 50 for a selected primary social category, 30 for any matching tag and 20 for any matching title, description or social author descriptor. Each signal counts once across all selected topics. The maximum is 100. Matching uses a small case-insensitive English dictionary with word boundaries and phrases. News has category tags, movies currently have only text signals. All or no interests score zero. Ambiguous words can match and synonyms can be missed.
- **Ordering** preserves source order on ties. The server sorts all 60 fictional social posts before slicing six per page, retaining unmatched posts. Remote ranking covers only each retrieved provider page. News, movies and social rotate one card per available source each round. Longer lists fill the tail. The client appends unique IDs without reranking earlier pages. Upstream lists may shift between requests.

These rules use explicit choices only. There is no behavioral history, collaborative filtering, AI inference or global upstream ranking.

Phase 4B passed ESLint, TypeScript, all 162 tests across eight files (139 existing and 23 new), and Git whitespace checks. External provider requests were mocked. Build verification was tracked separately at this milestone.

## Phase 4C cross-category search

The shared header keeps raw input local and submits a normalized query to the session Redux store after 400 ms without edits. Enter submits immediately. Clear and Escape cancel pending work and restore the feed on `/`. From Settings, Favorites or Trending, submitting navigates to `/`. Changing routes cancels a pending edit and restores the submitted Redux query or an empty input. A search submission updates Redux before navigation, preserving the new query. There is no saved history or shareable search URL.

`GET /api/search?q=artificial%20intelligence&type=all` accepts required `q`, optional `type` (default `all`, also `news`, `movie`, `social`) and optional opaque `cursor`. Trim and collapse whitespace, retaining case and punctuation. Queries must contain 2–100 Unicode code points after normalization. Controls, duplicate or unknown fields, invalid filters and incompatible cursors return 400. Encoded parameters are capped at 2,048 characters. Responses share the feed envelope, private no-store headers and sanitized errors.

Search ignores enabled sources, interests, headline category and movie genres. The aggregator runs selected providers concurrently and round-robins their native ordering without comparing relevance across sources.

- NewsAPI uses `/v2/everything`, English, relevancy order, ten articles per page and the existing 100-result window. Server-side X-Api-Key authentication requires development mode and `FEED_NEWS_SOURCE=newsapi`. Demo search matches all query terms across title, description and category without calling NewsAPI.
- TMDB uses bearer authentication at `/3/search/movie` with `en-US`, `include_adult=false` and native pages through page 500. Both remote searches reuse the normalizers, URL safeguards and eight-second timeout.
- Social searches all 60 simulated posts before slicing six per page. Every distinct case-insensitive word must match. Each scores its best field, with four points for title, two for tags, category or author name, handle or descriptor, and one for description. A contiguous title phrase adds five points per distinct term. Ties retain dataset order.

Version 2 base64url cursors carry a SHA-256 fingerprint of the normalized query, type and bounded provider positions. They are limited to 256 characters and incompatible with feed cursors. Successful sources advance independently. Excluded and exhausted sources stay inactive. Partial HTTP 200 responses keep good cards and retryable positions. Disabled news alone cannot create a continuation. Complete active-source failure returns 503. Manual retry preserves loaded pages. Pages adding unique IDs allow automatic loading on a fresh scroll and intersection when all active sources succeeded or only disabled news was unavailable. Repeated cursors stop pagination.

The existing RTK Query slice subscribes to either feed or search. Search keys use query and type. Only current pages contribute to the unique loaded count. Feed and search filters are separate. Unused search pages expire after 60 seconds and feed pages after 120 seconds. Clearing restores compatible cached pages while available.

A separate process-local search cache holds up to 128 successful remote pages for 60 seconds, evicting oldest insertions. Keys include source, mode, options, normalized query and page. Identical pending requests coalesce, with up to 128 distinct pending keys per cache. Failures are never cached as successes. Social matching stays local. Deployment-level quotas and rate limiting remain necessary.

Phase 4C passed ESLint, TypeScript, all 178 tests across nine files (162 existing and 16 new), and Git whitespace checks. External requests were mocked. Build verification was tracked separately at this milestone.

## Phase 4D Favorites

Bookmark news (including featured stories), movies and simulated posts from For You, search results or Trending. The same control removes a bookmark anywhere, including Favorites. The sidebar and mobile drawer show the total, capped visually at 999+ with the exact count available to assistive technology.

The session Redux store holds `favorites.ids` and `favorites.entities[id] = { item, savedAt }` through a sorted Redux Toolkit entity adapter. Each stable content ID identifies one complete normalized snapshot. Adding an existing ID preserves its original metadata and time. Action preparation records an ISO timestamp. Entries sort newest first, then by ascending ID for ties. Removing and saving again captures a new snapshot.

Favorites reads directly from Redux. The All, News, Movies and Social filters are local to that page. Changing preferences, resetting Settings, navigating or evicting a query leaves snapshots intact. Bookmark operations and the collection issue no provider data requests or cache invalidations. Images still use the existing restricted rendering path. Sample labels and simulated engagement disclosures remain visible.

The native bookmark button supports Enter and Space, a visible focus ring, outlined and filled icons and an accessible pressed state. Removing a card in Favorites returns focus to Saved items. The count announces filter changes. The empty collection’s return link clears a submitted search to show the personalized feed.

Browser and end-to-end checks, CI, attribution, deployment, the demo and assignment review remain open.

Phase 4D passed ESLint, TypeScript, 185 tests across ten files (178 existing and seven new) and Git whitespace checks. HTTP responses were mocked. Build verification was tracked separately at this milestone.

## Phase 4E dynamic Trending

`GET /api/trending` accepts no parameters. The response contains an overall `status` and `sections.newsapi`, `sections.tmdb` and `sections.social`. Each section has a success or failed status, up to six unique normalized items and a safe error code on failure. Successful and partial results return 200, including empty lists. Unknown parameters return 400, complete provider failure returns 503 and internal errors return 500. Responses use `private, no-store`.

- Recent headlines sorts the first ten general NewsAPI headlines by publication time, newest first. Missing or invalid dates come last. Ties keep provider order. This measures recency only. Demo mode shows three undated general stories in dataset order. Live news requires development mode, `FEED_NEWS_SOURCE=newsapi` and a server key. Public use requires appropriate licensing.
- Trending movies this week follows TMDB’s first English (en-US) page at `/3/trending/movie/week`, skipping malformed, explicitly adult and duplicate records. Ratings are display metadata.
- High-engagement discussions ranks all 60 fictional posts by simulated likes + 2 × comments + 3 × shares. Missing counts contribute zero. Ties keep dataset order. Computation is local on each request.

The server shares the feed’s process-local cache (128 completed entries and up to 128 pending keys). Identical requests coalesce. Successful general headlines last five minutes and weekly movies last fifteen minutes under a distinct key. Search has a separate cache. Failures are retried on demand. These bounds do not enforce production quotas across processes.

The dashboard uses one argument-free RTK Query entry retained for 120 seconds after the last subscriber leaves. There is no polling. Manual retry requests the overview again while keeping previous results visible during loading. Preferences, search, filters and bookmarks do not change this query.
