import { favorite, maxFavorites } from "../persistence/schema";
import { restoreSnapshot } from "../persistence/restore";
import { createEntityAdapter, createSelector, createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { ContentItem } from "@/types/content";

export interface FavoriteEntry {
  item: ContentItem;
  savedAt: string;
}

const adapter = createEntityAdapter<FavoriteEntry, string>({
  selectId: entry => entry.item.id,
  sortComparer: (a, b) => {
    if (a.savedAt !== b.savedAt) return a.savedAt > b.savedAt ? -1 : 1;
    return a.item.id === b.item.id ? 0 : a.item.id < b.item.id ? -1 : 1;
  },
});

function prepare(item: ContentItem) {
  return { payload: { item, savedAt: new Date().toISOString() } };
}

function admit(state: ReturnType<typeof adapter.getInitialState>, entry: FavoriteEntry) {
  if (state.ids.length >= maxFavorites || Object.hasOwn(state.entities, entry.item.id)) return;
  const result = favorite.safeParse(entry);
  if (result.success) adapter.addOne(state, result.data);
}

const favoritesSlice = createSlice({
  name: "favorites",
  initialState: adapter.getInitialState(),
  extraReducers: builder => {
    builder.addCase(restoreSnapshot, (state, { payload }) => {
      adapter.setAll(state, payload.favorites);
    });
  },
  reducers: {
    addFavorite: {
      prepare,
      reducer(state, { payload }: PayloadAction<FavoriteEntry>) {
        admit(state, payload);
      },
    },
    removeFavorite: adapter.removeOne,
    toggleFavorite: {
      prepare,
      reducer(state, { payload }: PayloadAction<FavoriteEntry>) {
        const id = payload.item.id;
        if (Object.hasOwn(state.entities, id)) adapter.removeOne(state, id);
        else admit(state, payload);
      },
    },
  },
});

export const favoritesReducer = favoritesSlice.reducer;
export const { addFavorite, removeFavorite, toggleFavorite } = favoritesSlice.actions;

export const {
  selectAll: selectFavorites,
  selectById: selectFavoriteById,
  selectTotal: selectFavoriteCount,
} = adapter.getSelectors(favoritesSlice.selectSlice);

type State = Parameters<typeof favoritesSlice.selectSlice>[0];

export function selectIsFavorite(state: State, id: string) {
  return Object.hasOwn(state.favorites.entities, id);
}

export const selectFavoritesByType = createSelector(
  [selectFavorites, (_: State, type: ContentItem["type"] | "all") => type],
  (entries, type) => type === "all" ? entries : entries.filter(({ item }) => item.type === type),
);
