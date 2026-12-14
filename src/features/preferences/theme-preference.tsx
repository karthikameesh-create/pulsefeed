"use client";

import { useLayoutEffect } from "react";
import { usePersistenceReady } from "../persistence/persistence-controller";
import { useAppSelector } from "@/store/hooks";
import { selectTheme } from "./preferences-slice";

export function ThemePreference() {
  const ready = usePersistenceReady();
  const theme = useAppSelector(selectTheme);

  useLayoutEffect(() => {
    if (!ready) return;
    const root = document.documentElement;
    if (theme !== "system") {
      root.dataset.theme = theme;
      return;
    }

    const scheme = window.matchMedia("(prefers-color-scheme: dark)");
    const apply = () => {
      root.dataset.theme = scheme.matches ? "dark" : "light";
    };
    apply();
    scheme.addEventListener("change", apply);
    return () => scheme.removeEventListener("change", apply);
  }, [ready, theme]);

  return null;
}
