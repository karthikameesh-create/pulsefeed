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

Open [localhost:3000](http://localhost:3000) to see the temporary landing page.

Phase 1 requires no API credentials. The tracked .env.example lists empty placeholders for `NEWS_API_KEY` and `TMDB_API_KEY`. When integrations are implemented, copy it to the Git-ignored .env.local and use the credentials only in server-side code. Keep both keys free of the `NEXT_PUBLIC_` prefix.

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
| `src/app` | App Router layout, landing page, metadata, and global design tokens |
| `src/components` | Reusable UI, starting with the wordmark |
| `src/features` | Domain logic, starting with theme preferences |
| `src/store` | Store factory, client provider, and typed hooks |
| `src/services` | Internal RTK Query API definition |
| `src/lib` | Shared utilities such as class merging |
| `src/types` | Normalized news, movie, and social content contracts |
| `tests` | Unit and integration tests |
| `docs` | Assignment documentation |

## Status

Phase 1 provides the landing screen, dark-default theme tokens and state, normalized content types, and an RTK Query base API with an empty endpoint registry. Provider integrations, the interactive dashboard, and persisted preferences are later milestones. See the [assignment requirements tracker](docs/requirements.md) for detail.
