"use client";

import { useState, type ReactNode } from "react";
import { Provider } from "react-redux";
import { ThemePreference } from "@/features/preferences/theme-preference";
import { makeStore } from "./store";

export function StoreProvider({ children }: { children: ReactNode }) {
  const [store] = useState(makeStore);

  return (
    <Provider store={store}>
      <ThemePreference />
      {children}
    </Provider>
  );
}
