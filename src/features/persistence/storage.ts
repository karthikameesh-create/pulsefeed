import type { AppStore, RootState } from "@/store/store";
import { selectFavorites } from "../favorites/favorites-slice";
import { restoreSnapshot, type Snapshot } from "./restore";
import { envelope, maxFavorites, recover } from "./schema";

export const storageKey = "pulsefeed:state";
export const maxLength = 1_000_000;

type ReadResult = { blocked: true } | { blocked: false; snapshot?: Snapshot };

export function decode(raw: string | null): ReadResult {
  if (!raw) return { blocked: false };
  if (raw.length > maxLength) return { blocked: true };
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) return { blocked: false };
    if (value.version === 1) return { blocked: false, snapshot: recover(value) };
    return { blocked: Object.hasOwn(value, "version") };
  } catch {
    return { blocked: false };
  }
}

export function encode(state: RootState) {
  if (state.favorites.ids.length > maxFavorites) return;
  const snapshot = envelope.safeParse({
    version: 1,
    preferences: state.preferences,
    favorites: selectFavorites(state),
    ordering: Object.entries(state.ordering.orders),
  });
  if (!snapshot.success) return;
  const json = JSON.stringify(snapshot.data);
  if (json.length <= maxLength) return json;
}

export type Status = "pending" | "ready" | "blocked" | "unsaved";

// One instance per provider. Effect replays reconnect without rehydrating.
export function createPersistence(store: AppStore) {
  let initialized = false;
  let preferences: RootState["preferences"];
  let favorites: RootState["favorites"];
  let ordering: RootState["ordering"];
  let lastRaw: string | null;
  let status: Status = "pending";

  return function connect(report: (status: Status) => void) {
    if (!initialized) {
      initialized = true;
      try {
        lastRaw = window.localStorage.getItem(storageKey);
        const result = decode(lastRaw);
        status = result.blocked ? "blocked" : "ready";
        if (!result.blocked && result.snapshot) store.dispatch(restoreSnapshot(result.snapshot));
      } catch {
        status = "blocked";
      }
      ({ preferences, favorites, ordering } = store.getState());
    }
    report(status);
    if (status === "blocked") return;

    function saveChanges() {
      const state = store.getState();
      if (preferences === state.preferences && favorites === state.favorites && ordering === state.ordering) return;
      ({ preferences, favorites, ordering } = state);
      try {
        const json = encode(state);
        const storage = window.localStorage;
        const current = storage.getItem(storageKey);
        // Another tab may have upgraded the schema since this tab opened.
        if (current !== lastRaw && decode(current).blocked) {
          status = "blocked";
        } else if (json === undefined) {
          status = "unsaved";
        } else {
          if (json !== current) storage.setItem(storageKey, json);
          lastRaw = json;
          status = "ready";
        }
      } catch {
        status = "unsaved";
      }
      report(status);
    }
    saveChanges();
    return store.subscribe(() => {
      if (status !== "blocked") saveChanges();
    });
  };
}
