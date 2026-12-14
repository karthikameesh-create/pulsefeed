"use client";

import { useState } from "react";
import { favorite, maxFavorites } from "../persistence/schema";
import { Bookmark } from "lucide-react";
import { useAppDispatch, useAppSelector, useAppStore } from "@/store/hooks";
import type { ContentItem } from "@/types/content";
import { selectIsFavorite, toggleFavorite } from "./favorites-slice";

export function BookmarkButton({ item, onRemove }: { item: ContentItem; onRemove?: () => void }) {
  const store = useAppStore();
  const [message, setMessage] = useState("");
  const dispatch = useAppDispatch();
  const saved = useAppSelector(state => selectIsFavorite(state, item.id));

  return (
    <>
      <button
        className="icon-button bookmark-button"
        type="button"
        aria-label={`Bookmark ${item.title}`}
        aria-pressed={saved}
        title={saved ? "Remove from Favorites" : "Save to Favorites"}
        onClick={() => {
          const action = toggleFavorite(item);
          dispatch(action);
          const state = store.getState();
          setMessage("");
          if (saved) onRemove?.();
          else if (!selectIsFavorite(state, item.id)) {
            setMessage(state.favorites.ids.length >= maxFavorites
              ? `Limit of ${maxFavorites} favorites reached. Remove a favorite first.`
              : !favorite.safeParse(action.payload).success
                ? "This item is too large or unsupported. Try another item."
                : "Saved data is too large. Remove a favorite or reset an order first.");
          }
        }}
      >
        <Bookmark size={20} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
      </button>
      {message && !saved && <span className="text-sm" role="alert">{message}</span>}
    </>
  );
}
