# PulseFeed — Personalized Content Intelligence Dashboard

News, movie recommendations and community discussions usually live in separate apps. PulseFeed brings them into one dashboard where readers choose which sources and topics to prioritize, search across them and save cards for later.

Built by **Ameesh Karthik** for the PGAGI SDE internship assignment.

## Live demo and source

[Open PulseFeed on Vercel](https://pulsefeed1.vercel.app) · [GitHub repository](https://github.com/karthikameesh-create/pulsefeed) · [Requirements tracker](docs/requirements.md)

**What you’ll see in the hosted demo**

News cards carry the label **Demo news · Fictional**. Movies come from the live TMDB API. Social posts, profiles and engagement counts are simulated. Live NewsAPI access is available in local development.

## Key features

- Personalize **For You** by source, interest and news category, or browse one source at a time.
- Search across sources from any dashboard page. Scroll for more results or use **Load more**.
- Explore **Trending** and bookmark cards in **Favorites** for later review.
- Reorder loaded cards by dragging or using move buttons. Each feed view remembers its own order.
- Switch between Dark, Light and System themes on desktop or mobile.

## Technology stack

| Layer | Tools |
| --- | --- |
| Application | Next.js 16 App Router, React 19, TypeScript 5 |
| Interface | Tailwind CSS 4, Lucide, React DnD, Framer Motion |
| State and validation | Redux Toolkit, React Redux, RTK Query, Zod |
| Quality and delivery | ESLint, Vitest, React Testing Library, jsdom, Playwright, GitHub Actions, Vercel |

## Application architecture

```mermaid
flowchart LR
  subgraph Browser
    UI[Dashboard] <--> Store[Redux Toolkit]
    Store <--> Local[(localStorage)]
    UI <--> Query[RTK Query]
  end
  subgraph Server
    Routes[Next.js route handlers] --> Feed[Aggregation and ranking]
    Feed --> News[News policy]
    Feed --> Social[Simulated posts]
    News --> Demo[Fictional stories]
  end
  Query <-->|JSON over HTTP| Routes
  Feed --> TMDB[TMDB API]
  News -->|Development only| API[NewsAPI]
```

[`src/app`](src/app) defines the pages and API routes. [Features](src/features) connect the dashboard to the [Redux store](src/store) and [RTK Query endpoints](src/services/content-api.ts). The [server](src/server) validates requests, calls providers and returns normalized cards with stable IDs.

## Content providers and data flow

| Source | Feed and search | Trending |
| --- | --- | --- |
| News | 21 fictional stories across seven categories in demo mode. Local NewsAPI mode uses Top Headlines and Everything. | General headlines by recency. Undated demo stories keep their original order. |
| Movies | TMDB popular titles, genre discovery and movie search using a server-side Bearer token. | TMDB weekly movie rankings. |
| Social | 60 local posts from 18 fictional profiles, six per page. Search requires all terms to match. | Simulated likes + 2 × comments + 3 × shares. |

- `GET /api/feed` requests selected sources concurrently and rotates through news, movies and social, taking one card per available source each round.
- `GET /api/search` uses the query and content filter independently of personalization. It interleaves each source’s search results.
- `GET /api/trending` returns up to six unique cards per section independently of feed settings.

Feed and search cursors track each source separately. Successful pages advance while temporary failures can be retried. The client keeps the first occurrence of each ID across pages.

## Personalization and recommendations

**All content** uses enabled sources and the preferred news category. Selecting all seven interests or none gives every card zero interest points and keeps movie discovery broad. For a narrower selection, technology maps to Science Fiction and science or career maps to Documentary. TMDB accepts either genre when both apply. Without a mapped genre, PulseFeed requests popular movies.

The [ranking function](src/server/feed/relevance.ts) adds each signal once, even if several interests match.

| Signal | Points |
| --- | ---: |
| A social post’s primary category is selected | +50 |
| Any tag matches an interest keyword | +30 |
| The title, description or social author descriptor matches an interest keyword | +20 |

A post matching all three earns 100 points. Keyword matching uses case-insensitive English words and phrases. Ties retain source order. PulseFeed ranks all social posts before pagination and ranks news and movies within each fetched page. Previously loaded pages stay in place.

## Redux state management and RTK Query

Redux slices hold preferences, favorites, custom orders and the submitted search. RTK Query manages infinite feed and search queries and a separate Trending query. After the last subscriber leaves, feed and Trending data remain cached for 120 seconds and search data for 60 seconds.

On startup, the browser validates `pulsefeed:state` in localStorage before the personalized feed requests data. Only preferences, up to 500 bookmark snapshots and up to 24 saved orders of 2,000 IDs each persist, subject to size and storage limits. Favorites open newest first without fetching fresh provider records. Search, pagination, API caches and credentials are excluded.

## Local installation and environment

Use Node.js 24 and npm 11. The original local setup used Node.js 24.19.0 and npm 11.17.0.

```sh
git clone https://github.com/karthikameesh-create/pulsefeed.git
cd pulsefeed
npm ci
cp -n .env.example .env.local
```

Edit `.env.local` to choose providers. For fictional news and simulated social posts, no credentials are needed.

```dotenv
FEED_NEWS_SOURCE=demo
NEWS_API_KEY=
TMDB_READ_ACCESS_TOKEN=
```

- **Movies** — Set `TMDB_READ_ACCESS_TOKEN` to your TMDB API Read Access Token. Without it, movies are unavailable and other configured sources still work.
- **Live local news** — Set `FEED_NEWS_SOURCE=newsapi` and supply `NEWS_API_KEY`. The [NewsAPI Developer plan](https://newsapi.org/pricing) permits development and testing only. Use `npm run dev`. Production builds served with `npm run start` block NewsAPI even with a key. Provider failures never substitute fictional stories.
- **No news** — The [example file](.env.example) defaults to `disabled`. An unset or unrecognized mode also disables news. A key alone cannot enable it.

```sh
npm run dev
```

Open [localhost:3000](http://localhost:3000). Restart the server after environment changes. To verify live local news, open [the technology feed](http://localhost:3000/api/feed?type=news&category=technology) and check for `newsMode: "newsapi"` and a successful news provider status. This uses provider quota.

## Using the dashboard

1. In [Settings](https://pulsefeed1.vercel.app/settings), select a subset of interests, choose a news category and leave at least one source enabled.
2. Return to **For You** and compare **All content** with a single-source tab. Individual tabs remain available even for sources excluded in Settings.
3. Choose **Customize order**, move a card and select **Done**. A featured lead story stays pinned. **Reset order** affects only the current view.
4. Search for a title or topic. Results update after 400 ms, or immediately on Enter. Press Escape to clear the search.
5. Bookmark a result or a [Trending](https://pulsefeed1.vercel.app/trending) card. Reload [Favorites](https://pulsefeed1.vercel.app/favorites) in the same browser to check persistence.

## Testing and GitHub Actions CI

The developer verified **262 Vitest tests** and **30 Playwright tests** locally and confirmed a successful GitHub Actions run.

```sh
npm run lint
npm run typecheck
npm run test
npx playwright install chromium
npm run test:e2e:prod
```

On Linux systems missing browser libraries, use `npx playwright install --with-deps chromium`.

[Vitest tests](tests) cover provider handling, ranking, state and UI behavior with mocked remote HTTP. [Playwright tests](e2e) run against a production Next.js server on `127.0.0.1:3100` with blank provider credentials and [intercepted API responses](e2e/support/api-mocks.ts). They exercise Chromium workflows including hydration, pagination, persistence and reordering. Live provider connectivity requires separate checks.

Use `npm run test:watch` for Vitest. After a production build, use `npm run test:e2e`, `npm run test:e2e:headed` or `npm run test:e2e:ui`. Open the HTML report with `npm run test:e2e:report`.

The [CI workflow](.github/workflows/ci.yml) runs on pushes and pull requests targeting `main` and on manual dispatch. It installs dependencies with `npm ci`, runs lint, type checking and Vitest, installs Chromium, then builds and runs Playwright. Failure diagnostics from the final step are retained for seven days.

## Deployment

The [hosted dashboard](https://pulsefeed1.vercel.app) runs on Vercel. To reproduce it, import the repository as a Next.js project, set `FEED_NEWS_SOURCE=demo` and `TMDB_READ_ACCESS_TOKEN` in the server environment, and deploy. Leave `NEWS_API_KEY` unset. For a local production check, run `npm run build` followed by `npm run start`.

## Security, resilience and accessibility

- Keep credentials in ignored `.env.local` or server environment settings. Never prefix them with `NEXT_PUBLIC_`. Search terms and feed preferences appear in request URLs and may appear in logs.
- The server validates inputs and provider responses, limits remote calls to eight seconds and returns sanitized errors. Partial results remain visible when another source fails.
- The interface includes a skip link, keyboard controls, focus recovery, position announcements and reduced-motion support. Move buttons provide an alternative to dragging on keyboards and touchscreens.

## Known limitations and design decisions

- Recommendations use explicit choices and a small keyword dictionary. Synonyms can be missed, and upstream pages can change between requests.
- Saved data belongs to one browser profile and origin. Clearing site data removes it. Tabs can overwrite each other, and storage failures can leave changes in memory only.
- Server caches and request coalescing are process-local. They do not enforce shared provider quotas across Vercel instances.
- Browser automation covers Chromium. Other engines, physical touch devices and assistive technology need separate verification.

## Credits and attribution

Developed by **Ameesh Karthik**. Movie data and posters come from [TMDB](https://www.themoviedb.org/). The official logo and notice appear in **Settings → About & Credits**.

> This product uses the TMDB API but is not endorsed or certified by TMDB.

[NewsAPI](https://newsapi.org/) supplies optional local news. The bundled Geist font is distributed under the [SIL Open Font License 1.1](src/app/fonts/OFL.txt).
