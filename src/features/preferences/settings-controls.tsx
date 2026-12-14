"use client";

import { Check, Film, MessageSquare, Newspaper, Plus, RotateCcw } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import { newsCategories, socialCategories } from "@/types/content";
import {
  resetPreferences, selectEnabledContentTypes, selectPreferredNewsCategory,
  selectSelectedInterests, selectTheme, setPreferredNewsCategory, setTheme,
  toggleContentType, toggleInterest,
} from "./preferences-slice";

const contentTypes = [
  { type: "news", label: "News", description: "Top headlines", Icon: Newspaper },
  { type: "movie", label: "Movies", description: "Popular films", Icon: Film },
  { type: "social", label: "Social", description: "Simulated posts", Icon: MessageSquare },
] as const;

export function ContentTypes() {
  const enabled = useAppSelector(selectEnabledContentTypes);
  const dispatch = useAppDispatch();

  return (
    <div className="mt-4 grid gap-2 sm:grid-cols-3" role="group" aria-label="Preferred content types">
      {contentTypes.map(({ type, label, description, Icon }) => {
        const checked = enabled.includes(type);
        const locked = checked && enabled.length === 1;
        return (
          <label key={type} className="preference-option">
            <Icon size={18} aria-hidden="true" />
            <span className="flex-1">
              <span id={type}>{label}</span>
              <span className="block text-xs text-muted" id={type + "-description"}>
                {description}{locked && " · Required until another type is enabled"}
              </span>
            </span>
            <input type="checkbox" checked={checked} disabled={locked}
              aria-labelledby={type} aria-describedby={type + "-description"}
              onChange={() => dispatch(toggleContentType(type))} />
          </label>
        );
      })}
    </div>
  );
}

export function Interests() {
  const selected = useAppSelector(selectSelectedInterests);
  const dispatch = useAppDispatch();

  return (
    <>
      <p className="my-3" role="status">{selected.length} of {socialCategories.length} selected</p>
      <div className="flex flex-wrap gap-2" role="group" aria-label="Content interests">
        {socialCategories.map(category => {
          const pressed = selected.includes(category);
          const Icon = pressed ? Check : Plus;
          return (
            <button type="button" className="preference-option" key={category}
              aria-pressed={pressed} onClick={() => dispatch(toggleInterest(category))}>
              <Icon size={16} aria-hidden="true" />
              {category}
            </button>
          );
        })}
      </div>
    </>
  );
}

export function NewsPreference() {
  const category = useAppSelector(selectPreferredNewsCategory);
  const dispatch = useAppDispatch();

  return (
    <label className="mt-4 grid gap-2 text-sm">
      Preferred headline category
      <select className="preference-option w-full max-w-xs" value={category}
        onChange={event => {
          const value = newsCategories.find(option => option === event.target.value);
          if (value) dispatch(setPreferredNewsCategory(value));
        }}>
        {newsCategories.map(value => (
          <option key={value} value={value}>{value[0].toUpperCase() + value.slice(1)}</option>
        ))}
      </select>
    </label>
  );
}

export function Appearance() {
  const theme = useAppSelector(selectTheme);
  const dispatch = useAppDispatch();

  return (
    <div className="mt-4 flex flex-wrap gap-2" role="radiogroup" aria-label="Theme">
      {(["light", "dark", "system"] as const).map(value => (
        <label className="preference-option" key={value}>
          <input type="radio" name="theme" checked={theme === value}
            onChange={() => dispatch(setTheme(value))} />
          {value[0].toUpperCase() + value.slice(1)}
        </label>
      ))}
    </div>
  );
}

export function ResetPreferences() {
  const dispatch = useAppDispatch();
  return (
    <button type="button" className="action-link justify-self-start" onClick={() => dispatch(resetPreferences())}>
      <RotateCcw size={16} aria-hidden="true" />
      Reset defaults
    </button>
  );
}
