"use client";

import { useAppSelector } from "@/store/hooks";

const labels = { dark: "Dark", light: "Light", system: "System" };

export function ThemePreference() {
  const theme = useAppSelector((state) => state.preferences.theme);

  return (
    <div className="theme-preference">
      <dt>Current theme preference</dt>
      <dd>{labels[theme]}</dd>
    </div>
  );
}
