import { createApi, fetchBaseQuery } from "@reduxjs/toolkit/query/react";
import type { ContentItem } from "@/types/content";
import type { FeedResponse } from "@/types/feed";

type FeedArgs = { type: ContentItem["type"] | "all"; category: "technology" };
export type FeedPage = Exclude<FeedResponse, { status: "error" }>;

export const contentApi = createApi({
  reducerPath: "pulseFeedApi",
  baseQuery: fetchBaseQuery({ baseUrl: "/api" }),
  endpoints: (build) => ({
    getFeed: build.infiniteQuery<FeedPage, FeedArgs, string | null>({
      keepUnusedDataFor: 120,
      infiniteQueryOptions: {
        initialPageParam: null,
        getNextPageParam: (last, _pages, _param, params) =>
          last.hasMore && last.nextCursor && !params.includes(last.nextCursor)
            ? last.nextCursor : undefined,
      },
      query: ({ queryArg, pageParam }) => ({
        url: "feed",
        params: { ...queryArg, cursor: pageParam ?? undefined },
      }),
    }),
  }),
});
