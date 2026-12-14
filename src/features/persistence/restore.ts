import { createAction } from "@reduxjs/toolkit";
import type { FavoriteEntry } from "../favorites/favorites-slice";
import type { PreferencesState } from "../preferences/preferences-slice";

export interface Snapshot {
  preferences: PreferencesState;
  favorites: FavoriteEntry[];
  // Oldest edit first, matching the ordering reducer's eviction policy.
  ordering: [string, string[]][];
}

export const restoreSnapshot = createAction<Snapshot>("persistence/restore");
