import { orderingReducer } from "@/features/ordering/ordering-slice";
import { favoritesReducer } from "@/features/favorites/favorites-slice";
import { searchReducer } from "@/features/search/search-state";
import { combineReducers, configureStore } from "@reduxjs/toolkit";
import { preferencesReducer } from "@/features/preferences/preferences-slice";
import { contentApi } from "@/services/content-api";

// Redux probes the reducers during composition. Keep that work outside render.
const rootReducer = combineReducers({
  preferences: preferencesReducer,
  favorites: favoritesReducer,
  ordering: orderingReducer,
  search: searchReducer,
  [contentApi.reducerPath]: contentApi.reducer,
});

export function makeStore() {
  return configureStore({
    reducer: rootReducer,
    middleware: (getDefaultMiddleware) =>
      getDefaultMiddleware().concat(contentApi.middleware),
  });
}

export type AppStore = ReturnType<typeof makeStore>;
export type RootState = ReturnType<AppStore["getState"]>;
export type AppDispatch = AppStore["dispatch"];
