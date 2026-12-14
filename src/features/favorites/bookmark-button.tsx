"use client";

import { Bookmark } from "lucide-react";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { ContentItem } from "@/types/content";
import { selectIsFavorite, toggleFavorite } from "./favorites-slice";

export function BookmarkButton({ item, onRemove }: { item: ContentItem; onRemove?: () => void }) {
  const dispatch = useAppDispatch();
  const saved = useAppSelector(state => selectIsFavorite(state, item.id));

  return (
    <button
      className="icon-button bookmark-button"
      type="button"
      aria-label={`Bookmark ${item.title}`}
      aria-pressed={saved}
      title={saved ? "Remove from Favorites" : "Save to Favorites"}
      onClick={() => {
        dispatch(toggleFavorite(item));
        if (saved) onRemove?.();
      }}
    >
      <Bookmark size={20} fill={saved ? "currentColor" : "none"} aria-hidden="true" />
    </button>
  );
}
