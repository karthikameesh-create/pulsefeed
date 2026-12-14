import type { TrendingData } from "@/types/trending";
import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { FeedArgs } from "@/features/feed/preferences";
import type { FeedResponse } from "@/types/feed";

export type FeedPage = Exclude<FeedResponse, { status: "error" }>;

const pagination = {
  initialPageParam: null,
  getNextPageParam: (last: FeedPage, _pages: FeedPage[], _param: string | null, params: (string | null)[]) =>
    last.hasMore && last.nextCursor && !params.includes(last.nextCursor) ? last.nextCursor : undefined,
};

type SearchArgs = { q: string; type: FeedArgs["type"] };

export const contentApi = createApi({
  reducerPath: "pulseFeedApi",
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  endpoints: (build) => ({
    getTrending: build.query<TrendingData, void>({
      keepUnusedDataFor: 120,
      query: () => "trending",
    }),
    search: build.infiniteQuery<FeedPage, SearchArgs, string | null>({
      keepUnusedDataFor: 60,
      infiniteQueryOptions: pagination,
      query: ({ queryArg, pageParam }) => ({
        url: "search",
        params: { ...queryArg, cursor: pageParam ?? undefined },
      }),
    }),
    getFeed: build.infiniteQuery<FeedPage, FeedArgs, string | null>({
      keepUnusedDataFor: 120,
      infiniteQueryOptions: pagination,
      query: ({ queryArg, pageParam }) => ({
        url: "feed",
        params: { ...queryArg, cursor: pageParam ?? undefined },
      }),
    }),
  }),
});
