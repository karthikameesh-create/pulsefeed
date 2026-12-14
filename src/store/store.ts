import { encode } from "@/features/persistence/storage";
import { orderingReducer } from "@/features/ordering/ordering-slice";
import { addFavorite, favoritesReducer, toggleFavorite } from "@/features/favorites/favorites-slice";
import { searchReducer } from "@/features/search/search-state";
import { combineReducers, configureStore, type UnknownAction } from "@reduxjs/toolkit";
import { preferencesReducer } from "@/features/preferences/preferences-slice";
import { contentApi } from "@/services/content-api";

// Redux probes the reducers during composition. Keep that work outside render.
const combined = combineReducers({
  preferences: preferencesReducer,
  favorites: favoritesReducer,
  ordering: orderingReducer,
  search: searchReducer,
  [contentApi.reducerPath]: contentApi.reducer,
});

export type RootState = ReturnType<typeof combined>;

function rootReducer(state: RootState | undefined, action: UnknownAction): RootState {
  const next = combined(state, action);
  // Admission depends on the entire envelope. Restoration is already bounded
  // on read and removals must always work, even after a failed save.
  if (state && (addFavorite.match(action) || toggleFavorite.match(action)) &&
      next.favorites.ids.length > state.favorites.ids.length && encode(next) === undefined) {
    return state;
  }
  return next;
}

export function makeStore() {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(contentApi.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type AppDispatch = AppStore["dispatch"];
