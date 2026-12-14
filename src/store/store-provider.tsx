"use client";

import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { PersistenceController } from "@/features/persistence/persistence-controller";
import { ThemePreference } from "@/features/preferences/theme-preference";
import { makeStore } from "./store";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [{ store, serverState }] = useState(() => {
    const store = makeStore();
    // Suspense boundaries may hydrate after the persistence layout effect.
    return { store, serverState: store.getState() };
  });

  return (
    <Provider store={store} serverState={serverState}>
      <PersistenceController>
        <ThemePreference />
        {children}
      </PersistenceController>
    </Provider>
  );
}
