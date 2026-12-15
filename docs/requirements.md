# Assignment requirements tracker

This tracker reflects the available assignment summary. Cross-check it against the original PGAGI Consultancy Pvt. Ltd. assignment before final submission.

## Phase 6A.2 production browser checks

**Phase 6A.1 evidence** — Playwright 1.66.0 discovered eight tests and executed all eight against a clean Next.js 16.5.1 Turbopack production build. All eight passed with no retries. The first launch failed before assertions because Ubuntu lacked libnspr4, libnss3 and libasound2t64. The successful runs used temporary extracted libraries via LD_LIBRARY_PATH without installing OS packages. On a minimal WSL image, make those libraries available before running Chromium.

Four smoke tests verify initial feed uniqueness and loading, category requests, dashboard routes and a 390×844 drawer with width checks. Four direct navigation tests restore a version-one bookmark and preferences on every route and check for React #418, console failures and uncaught errors. For You must use the restored query immediately.

See the [Playwright runbook](../README.md#phase-6a2-production-browser-checks) for installation, debugging scripts and diagnostics. Run `npm ci`, `npx playwright install chromium` and `npm run test:e2e:prod`. The suite builds once, starts a dedicated production server on 127.0.0.1 port 3100 and isolates storage and mocks per test. Blank provider credentials and browser interception keep feed, search and Trending offline from providers. Use `npm run test:e2e:report` for results and failure traces.

**Phase 6A.2 evidence** — Vitest passed 258 tests in 14 files. Playwright discovered 30 Chromium tests across eight files, including the eight original checks. The Turbopack production build passed. All 30 passed in 21.0 seconds and again in 21.9 seconds with two workers, zero retries and no skips. Neither run reported unexpected requests, browser errors or hydration failures. Two runs provide a basic repeatability check only. Run `npm run test:e2e:prod` to build and test, then `npm run test:e2e` to repeat against the same build.

- Settings tests check source locking, interests, category, effective requests, explicit browsing and reset without losing bookmarks or saved order. Theme checks cover Light, Dark, persisted System, live scheme changes and feed cache reuse.
- Search tests control the 400 ms debounce, verify normalized requests, release a delayed News response after Movies renders, and exercise cross-route Enter, empty results, Clear and Escape.
- Favorites tests save from For You and Trending, filter, reload and remove with focus recovery. Storage regressions cover malformed JSON, future versions and a runtime movie with a 16,385-character description that must leave existing bookmarks and subsequent saves intact.
- Native Chromium handle dragging and keyboard moves check exact order, pinned news, bookmark identity, boundaries, announcements and both reset focus targets. Two-page edits preserve unavailable IDs through partial restoration, another reload and reset.
- Wheel scrolling exercises IntersectionObserver. Manual loading checks terminal count focus, failed-cursor retry and cancellation of focus transfer. Mock responses cover disabled news, total outage and TMDB recovery with a repeated headline. Per-endpoint promise gates control pending responses without sleeps.
- Reduced-motion checks cover navigation, keyboard customization, card entry animation and document width at 320, 390, 768 and 1440 px.

Remaining QA includes other engines, physical touch, assistive technology, first paint, longer content and live integration under permitted provider conditions. These checks do not certify accessibility or assignment compliance. CI, licensing review, quota safeguards, deployment, final assignment review and demo preparation remain open.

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

The [source layout](../README.md#architecture) separates dashboard and API routes in `src/app`, session features in `src/features`, RTK Query endpoints in `src/services` and provider policies, ranking and aggregation in `src/server`.

**Pending** means implementation has yet to begin. **In Progress** means part of the requirement exists or verification is outstanding. **Verified** means implementation and validation support the listed requirement.

| # | Requirement | Status | Evidence or remaining work |
| --- | --- | --- | --- |
| 1 | Next.js, React, TypeScript and Tailwind CSS | Verified | Phase 1 production build verified the foundation. Phase 2 lint and type checking passed with the new App Router dashboard. |
| 2 | Redux Toolkit and RTK Query | Verified | Type checking and tests cover isolated stores and base API registration. |
| 3 | NewsAPI integration | In Progress | Server headlines provider tested with mocks. Feed route implemented. Dashboard connected. Developer verified ten live headlines through the route. |
| 4 | TMDB integration | In Progress | Popular and genre discovery requests tested with mocks. Feed route implemented. Dashboard connected. Live Bearer verification passed before Phase 4F.2. Attribution remains open. |
| 5 | Mock social media API | In Progress | Deterministic simulated provider implemented separately from fixtures. Available via the feed route. |
| 6 | Personalized unified content feed | In Progress | Restored initial query verified in Chromium. Broader personalization checks remain. |
| 7 | Responsive sidebar and header | In Progress | Shared shell, active links, skip link, and native modal navigation are implemented. Each route has a distinct document title for route announcements. jsdom tests cover drawer dismissal and focus transfer to the active desktop link at the breakpoint. Chromium viewport and keyboard checks passed. Screen reader review remains. |
| 8 | Trending section | Verified | Three dynamic sections with up to six items each. Automated tests cover ranking, caching, partial failures, retry and bookmarks. |
| 9 | Favorites section | Verified | Browser-local bookmarks, filtering, cache independence, accessible removal and navigation counts have automated coverage. Chromium workflows passed. |
| 10 | Settings section | Verified | Settings controls, keyboard interaction, reset and navigation within a session are covered by jsdom tests. Editing is tracked under configurable preferences. |
| 11 | Configurable user preferences | In Progress | Redux editing and feed integration implemented. Chromium reload checks passed. |
| 12 | Debounced cross-category search | In Progress | Implemented with mocked provider and dashboard tests. Chromium workflows passed. |
| 13 | Pagination or infinite scrolling | In Progress | Independent feed cursors tested. Incremental loading tested in jsdom. Chromium workflows passed. |
| 14 | React DnD content reordering | In Progress | Browser-local ordering and accessible controls pass automated tests. Native drop passed in an isolated Chromium grid. Production Chromium drag, keyboard and partial restoration passed. |
| 15 | Dark/light theme with persistence | In Progress | Dark, Light and System work across routes. Browser first-paint verification remains. |
| 16 | Framer Motion animations | In Progress | Position transitions and reduced motion checked in an isolated Chromium grid. Full dashboard verification remains. |
| 17 | Loading, error, empty and partial API failure states | In Progress | Reusable skeleton, error, empty, and image fallback components exist. Tests cover retry, the Favorites empty state, and image fallback. Dashboard tests cover partial results, disabled news and retries. |
| 18 | Server-side API key management | In Progress | Server-only providers read keys on demand. Mock tests verify missing keys and sanitized failures. Route redaction tested. Review deployment logging before release. |
| 19 | Unit and integration testing | Verified | Phase 4A passed 139 tests across seven files, including the original provider and dashboard suites, covering the foundation, dashboard routes and navigation, fixture counts, unique IDs, Trending membership, filtering, content cards, preferences, and UI states. |
| 20 | Playwright E2E testing | In Progress | 30 production Chromium checks cover smoke, hydration and complete workflows. |
| 21 | GitHub Actions CI | Pending | Configure continuous integration. |
| 22 | Vercel deployment | Pending | Deploy and verify the dashboard. |
| 23 | Professional README and documentation | In Progress | Final review remains. The README covers setup, routes, phase scope, and manual browser checks. This tracker covers all 27 summary items. |
| 24 | Demo video | Pending | Record the completed assignment. |
| 25 | Optional authentication | Pending | Optional follow-up. |
| 26 | Optional periodic feed updates | Pending | Optional follow-up. |
| 27 | Optional multilingual support | Pending | Optional follow-up. |

## Phase 3A evidence and remaining work

[Server provider details](../README.md#phase-3a-server-providers) cover the shared result contract, Zod validation, HTTP handling and provider pagination. Tests mock fetch and credentials for normalization, limits, malformed responses, timeouts and upstream errors. Simulated social pages require no external service.

Manual checks succeeded for NewsAPI and TMDB v3 API-key authentication. Later checks verified live TMDB Bearer authentication before Phase 4F.2. Missing `TMDB_READ_ACCESS_TOKEN` or `NEWS_API_KEY` affects only the corresponding provider. Keep both in server-only environment variables. NewsAPI Developer access is development-only.

Phase 6B.2 completed TMDB attribution in Settings → About & Credits. The required notice appears alongside the official logo, which opens TMDB in a new tab.


## Phase 3B evidence

[Unified feed contract, examples and manual checks](../README.md#phase-3b-unified-feed) cover concurrent aggregation at `GET /api/feed`. Use `type=all|news|movie|social`, a NewsAPI `category` (default technology) and an optional `cursor`. Duplicate and unknown parameters fail with 400. Local checks after `npm run dev` include `curl -i 'http://localhost:3000/api/feed?type=social'` and `curl -i 'http://localhost:3000/api/feed?type=invalid'`.

An exhausted social request can return HTTP 200 with the following body.

```json
{"status":"success","newsMode":"disabled","providers":{"newsapi":{"status":"excluded"},"tmdb":{"status":"excluded"},"social":{"status":"exhausted"}},"items":[],"hasMore":false,"nextCursor":null}
```

A mixed request can return HTTP 200 with partial failure even if the successful page is empty.

```json
{"status":"partial","newsMode":"disabled","providers":{"newsapi":{"status":"failed","error":"disabled"},"tmdb":{"status":"success"},"social":{"status":"exhausted"}},"items":[],"hasMore":false,"nextCursor":null}
```

Reuse the same filters with the validated, unsigned base64url cursor. Only successful pages advance. Manual continuation retries temporarily failed pages. Disabled news alone cannot extend feed or search pagination. With news disabled and only Social also selected, page ten is terminal. Total active failure returns 503 without continuation. Successful remote pages share 128 FIFO slots with five-minute news and fifteen-minute movie TTLs. Process-local coalescing and caching cannot guarantee quota compliance or sharing across cold starts, instances or regions.

Set server-only `FEED_NEWS_SOURCE` and restart the server. Feed, Search and Trending share the same policy.

- `disabled`, unset or unrecognized values disable news. Selected news reports `disabled` without reading credentials or making requests.
- `demo` works locally and in production without a key. The 21 fictional stories cover seven categories, three each. Cards keep the “Demo news · Fictional” label in Favorites and have no external destination.
- `newsapi` requires local development (`NODE_ENV=development`) and `NEWS_API_KEY`. Production blocks it even with a key. Live failures never trigger demo substitution.

Feed and Search report the effective `newsMode` as `disabled`, `demo` or `newsapi`. The existing `newsapi` provider slot carries either enabled mode for compatibility.

Vitest passed 109 tests in seven files (70 prior and 39 new). Remote verification used mocks. The developer verified the clean Phase 3B build.

## Phase 3C evidence

- For You uses the existing RTK Query infinite endpoint cache keyed by type, effective category and canonical source and interest selections. Inactive pages expire after 120 seconds. No polling or focus refetch runs. News and movies use provider results, social posts are simulated.
- The first request omits the cursor. Further pages require hasMore and an unused opaque nextCursor. The first occurrence per ID wins in page order. A fresh scroll and button intersection allow one automatic request after new unique items arrive, including partial pages affected only by disabled news. Pending requests, temporary failures, continuation errors, empty pages and duplicate-only pages block automatic requests. Manual continuation and same-page retry preserve prior cards. Partial warnings name unavailable sources. Disabled-only failures have no retry.
- News uses local artwork only. Next accepts HTTPS TMDB posters under `image.tmdb.org/t/p/w500/` with one filename, no query and no redirects. The component validates raster filenames and falls back locally on rejection or failure.
- Lint, type checking and 121 tests in seven files passed. Twelve new dashboard cases use isolated stores or image renders. Remote HTTP is mocked.
- Run `FEED_NEWS_SOURCE=newsapi npm run dev` locally with the server key. Use demo or disabled for deployment.

## Phase 3D.2 corrections

The dashboard uses `next/font/local` to load the bundled Geist Latin variable WOFF2 (`src/app/fonts/geist-latin.woff2`, weights 100–900) through `--font-geist-sans`. The SIL Open Font License 1.1 is included in `src/app/fonts/OFL.txt`. Builds require no Google Fonts download.

Featured and standard news omit the artwork frame unless an approved illustration belongs to the item. The dashboard uses the current filter’s continuation to recover partial results. Only current failures remain in the warning. Tests cover recovery, stale observers, fresh scrolling and late responses across filters.

The developer verified live NewsAPI integration (ten articles through the route) and reported browser checks. Social pagination and partial-failure behavior were verified. The pre-correction baseline passed lint, type checking, 121 tests across seven files and a clean production build with dynamic `/api/feed` and static dashboard routes.

Phase 3D.2 passed 128 tests across seven files with mocked HTTP. At that milestone, browser checks and a fresh build were pending and network access blocked TMDB Bearer verification. Public endpoint quota protection and the full original assignment cross-check remain open. Preview routes do not complete Phase 4–8 functionality.

Successful page caching and request coalescing reduce ordinary upstream traffic. Each serverless instance has its own cache. Failures are uncached, so repeated failures can generate additional requests. There is no global provider quota enforcement. Evaluate deployment-level rate protection for the public feed endpoint before release.

**Phase 6 Playwright requirement**

Use Tab and Enter or Space to activate Load more. Hold the response and check the loading announcement, duplicate prevention and keyboard focus. Fail the continuation, verify focus and keyboard access to Retry loading more, then retry to a terminal page. Record the focused element and next Tab destination when the button disappears. Check that focus stays usable and that ordinary automatic pagination never moves it. Check both themes at 320, 375, 768, 1024, 1280 and 1440 pixels with long headlines, publisher names and tags.

## Phase 3E simulated community content

The local provider serves 60 posts from 18 fictional profiles across seven interest categories. Fixed IDs, ISO publication timestamps, primary categories, tags and deterministic simulated engagement support personalization, search and Trending. Social cards disclose the simulation and present likes, comments and shares as read-only statistics. Interactive social features remain deferred.

Six posts per default page yield ten pages with no continuation after page ten. The provider still accepts sizes 1–20. A full initial unified response contains 10 articles, 20 movies and six posts. Tests cover the [category distribution](../README.md#phase-3e-community-feed), profile consistency, cursor traversal, aggregation and accessible rendering.

Phase 3E passed lint, type checking, 131 tests across seven files and Git whitespace checks. The developer verified a clean Phase 3E production build. External browser verification remains pending. Earlier deployment limitations still apply.

## Phase 4A preferences

[Settings and Redux defaults](../README.md#phase-4a-settings) cover preference editing. All three content types start enabled. Both the controls and reducer preserve at least one. The seven interests start selected and can all be cleared to skip interest boosts while retaining feed content. The headline selector shares the server’s accepted NewsAPI categories and defaults to technology.

Dark is the initial theme. Light and Dark apply immediately, and System listens for device changes until deselected or unmounted. Reset defaults restores every preference including Dark without clearing RTK Query data. Navigation retains choices under the same provider.

The developer verified a clean Phase 4A production build.

## Phase 4B personalized feed

[Retrieval and scoring details](../README.md#phase-4b-personalized-feed) describe the existing Redux → RTK Query → feed route flow. All content requests enabled sources and the preferred NewsAPI category. News follows that category, Movies shows popular titles and Social keeps editorial order even when excluded from All content. NewsAPI Developer remains development-only.

Canonical `sources` and `interests` lists extend All content requests, RTK cache keys and optional v1 cursor fields. Incompatible cursors return 400. Theme stays local. TMDB discovery uses Science Fiction (878) for technology and Documentary (99) for science or career/education, combining genres with OR. Mode and ordered genres separate cached pages. Unmapped selections use popular movies. All or zero interests preserve broad retrieval and order.

Selected social category (+50), matching tags (+30) and whole-word or phrase matches in title, description or profile descriptor (+20) count once per signal. All 60 simulated posts rank before pagination. Remote results rank within each fetched page using available signals. Stable ties, source rotation and first-ID-wins appends preserve diversity and prior cards. Keyword ambiguity and shifting upstream pages limit precision. No history tracking or global ranking is implied.

Browser checks and full assignment verification remain open.

Phase 4B passed ESLint, TypeScript, all 162 tests across eight files (139 existing and 23 new), and Git whitespace checks. External provider requests were mocked. Build verification was tracked separately at this milestone.

## Phase 4C search

[Search behavior and request details](../README.md#phase-4c-cross-category-search) cover the shared dashboard header, session query and existing RTK Query infinite API. After 400 ms or Enter, `GET /api/search` takes a normalized 2–100 character `q`, optional `type=all|news|movie|social` and optional `cursor`. Search bypasses recommendation preferences. Clear restores the compatible feed and its filter. Route changes cancel pending edits and restore the submitted query or an empty field. Intentional searches submit before navigating to For You.

Development-only NewsAPI Everything uses English relevance ordering. TMDB popular, discovery, search and weekly results exclude explicit `adult: true` records while accepting false or missing flags. Valid filtered pages preserve native totals and continuation. Wholly malformed pages still fail. Social requires all words across title, author, category, tags and description, favoring title phrases before individual title, metadata and description matches. Stable ties retain dataset order across six-post pages.

Version 2 cursors bind the query fingerprint, type and positions. Concurrent results are interleaved and deduplicated. Temporary failures preserve positions for manual retry and pause automatic loading. Only terminal success with no visible cards shows a genuine empty state in feed or search. Partial pages retain source disclosures and any usable continuation. Search has an independent 128-entry, 60-second provider cache and 60-second unused client retention. Production news remains disabled. Public quota enforcement remains open.

At this milestone, outstanding work included the external clean build, browser and provider verification, persistence, reordering, animation, Playwright, CI, deployment, attribution, the demo and full assignment review.

Phase 4C passed ESLint, TypeScript, all 178 tests across nine files (162 existing and 16 new), and Git whitespace checks. External requests were mocked. Build verification was tracked separately at this milestone.

## Phase 4D bookmarks

The existing Redux store adds a sorted entity adapter under `favorites`. Its ordered `ids` reference `entities[id]` entries containing the full normalized `item` snapshot and ISO `savedAt`. Stable IDs prevent duplicates. Save time sorts descending with ascending ID for ties. Snapshots survive query eviction, navigation and preference resets without refetching provider data.

Featured and standard news, movies and simulated social cards share a keyboard-operable pressed bookmark button across feed, search, Trending and Favorites. Saved samples remain labeled. Both navigation layouts show the total. Favorites filters independently by All, News, Movies or Social, announces matching counts and focuses the collection heading after removal. Separate empty states offer a return to the personalized feed or a filter reset.

Browser and Playwright verification, CI, attribution, deployment, demo and final assignment review remain outstanding.

Phase 4D passed ESLint, TypeScript, 185 tests across ten files (178 existing and seven new) and Git whitespace checks. HTTP responses were mocked. Build verification was tracked separately at this milestone.

## Phase 4E dynamic Trending

[Trending behavior and cache policy](../README.md#phase-4e-dynamic-trending) cover the section contract, source restrictions and ranking. Check `/trending` with news disabled and enabled in development. Verify the section counts, simulated engagement disclosure, keyboard bookmarks and saved states after navigation. Live weekly TMDB responses and responsive layouts still need browser verification.
