# PulseFeed

PulseFeed is a personalized content intelligence dashboard in development. Its goal is to bring news, movie recommendations, and social posts into one customizable feed.

Built by Ameesh Karthik for the Software Development Engineer internship assignment at PGAGI Consultancy Pvt. Ltd.

## Stack

Next.js 16 App Router with Turbopack, Cache Components, and Partial Prefetching. React 19, strict TypeScript 5, Tailwind CSS 4, and Geist power the UI. Redux Toolkit, React Redux, and RTK Query provide the state and data foundations. ESLint, Vitest, React Testing Library, and jsdom support local validation.

## Local development

Use Node.js 24.19.0 and npm 11.17.0, the versions used for this phase.

```sh
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000) to explore the sample dashboard.

Phase 2 requires no API credentials. The tracked .env.example lists empty placeholders for `NEWS_API_KEY` and `TMDB_API_KEY`. When integrations are implemented, copy it to the Git-ignored .env.local and use the credentials only in server-side code. Keep both keys free of the `NEXT_PUBLIC_` prefix.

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
| `src/app` | Root layout, shared dashboard route group, metadata, and global design tokens |
| `src/components` | Dashboard navigation, page layout, content cards, and reusable UI states |
| `src/features` | Feed fixtures, local filter state, and Redux theme preferences |
| `public/art` | Original SVG story illustrations and movie posters |
| `src/store` | Store factory, client provider, and typed hooks |
| `src/services` | Internal RTK Query API definition |
| `src/lib` | Shared utilities such as class merging |
| `src/types` | Normalized news, movie, and social content contracts |
| `tests` | Unit and integration tests |
| `docs` | Assignment documentation |

## Dashboard routes

| Route | Phase 2 behavior |
| --- | --- |
| `/` | Featured story and 15 fictional news, movie, and social items with local content-type filters |
| `/trending` | Six editorial selections from the same fixtures |
| `/favorites` | Saved-content preview with a link back to the feed |
| `/settings` | Preference previews and a read-only Redux theme preference |

The feed and Trending are marked as sample content. The fixtures use the shared `ContentItem` union, stable IDs, fixed dates, and local artwork. Movie scores are illustrative. The Trending picks are editorially selected.

Phase 2 adds navigation and the fixture dashboard to the Phase 1 foundation. Provider integrations, live search, saving, editable and persisted preferences, theme switching, drag-and-drop, and rule-based personalization are planned for later phases. See the [assignment requirements tracker](docs/requirements.md).

## Manual browser checks

Run `npm run dev`, then open [localhost:3000](http://localhost:3000) in a browser.

1. Visit all four routes. Check that the browser title matches the route label followed by ` | PulseFeed`. Check the active navigation link, page heading, and browser Back behavior.
2. On the feed, select News, Movies, Social, and All content. Confirm the article count goes from 15 to 5 for each category and returns to 15. Check the featured story and the long library title.
3. Test at widths of 1440, 1280, 1024, 768, 375, and 320 pixels. Check for horizontal scrolling, overlapping controls, and clipped titles. Confirm three, two, and one-column layouts at their respective widths.
4. Below 1024 pixels, open the menu with the keyboard. Confirm focus starts on Close navigation, Tab stays within the drawer, and the background cannot be clicked. Press Escape, use the close button, and select a route in separate passes. Check that focus returns to the trigger after dismissal. Reopen the drawer and widen the viewport to desktop size. Confirm the drawer closes and the active sidebar link receives focus.
5. Tab to the skip link and activate it. Check focus reaches the main landmark and the filters are keyboard-operable. Confirm search is disabled and the Favorites and Settings copy describes future behavior.
6. Block an illustrated card’s local image request in browser developer tools and reload. Confirm fallback artwork appears and the title and metadata remain available.
