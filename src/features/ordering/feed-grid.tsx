"use client";

import { Check, ListOrdered, RotateCcw } from "lucide-react";
import { useLayoutEffect, useRef, useState, useSyncExternalStore } from "react";
import { DndProvider } from "react-dnd";
import { HTML5Backend } from "react-dnd-html5-backend";
import { useAppDispatch, useAppSelector } from "@/store/hooks";
import type { ContentItem } from "@/types/content";
import { moveCard, orderedItems, type DragCard } from "./order";
import { maxOrderSize, resetOrder, selectOrder, setOrder } from "./ordering-slice";
import { ReorderableContentCard } from "./reorderable-content-card";

const preference = "(prefers-reduced-motion: reduce)";

function subscribeMotion(update: () => void) {
  const media = window.matchMedia(preference);
  media.addEventListener("change", update);
  return () => media.removeEventListener("change", update);
}

function prefersReducedMotion() {
  return window.matchMedia(preference).matches;
}

export function FeedGrid({ items, context, editing, toggle }: {
  items: ContentItem[];
  context: string;
  editing: boolean;
  toggle: () => void;
}) {
  const reduced = useSyncExternalStore(subscribeMotion, prefersReducedMotion, () => true);
  const dispatch = useAppDispatch();
  const saved = useAppSelector(state => selectOrder(state, context));
  const [announcement, announce] = useState("");
  const customize = useRef<HTMLButtonElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const resetting = useRef(false);
  useLayoutEffect(() => {
    if (!saved && resetting.current) {
      resetting.current = false;
      (customize.current ?? list.current)?.focus();
    }
  }, [saved]);
  const cards = saved ? orderedItems(items, saved) : items;
  const limited = cards.length > maxOrderSize;

  function move(source: DragCard, target: string) {
    const result = moveCard(cards, context, source, target);
    if (!result) return;
    dispatch(setOrder({ context, ids: result.ids }));
    announce(`${result.title} moved to position ${result.position} of ${cards.length}.`);
  }

  return (
    <>
      <div className="mb-3 flex flex-wrap items-center gap-x-3">
        {(editing || (!limited && cards.length > 1)) && (
          <button ref={customize} type="button" className="action-link" onClick={toggle}>
            {editing ? <Check size={16} /> : <ListOrdered size={16} />}
            {editing ? "Done" : "Customize order"}
          </button>
        )}
        {saved && (
          <button type="button" className="action-link" onClick={() => {
            resetting.current = true;
            dispatch(resetOrder(context));
            announce("Recommended order restored.");
          }}>
            <RotateCcw size={16} /> Reset order
          </button>
        )}
      </div>
      {editing && !limited && (
        <p className="mb-3 text-sm text-muted">
          Drag a handle onto another card or use the arrows to move earlier or later.
          Changes apply only to this For You view. Featured news stays fixed.
        </p>
      )}
      {limited && <p className="mb-3 text-sm text-muted">Reordering pauses above {maxOrderSize} loaded cards. All cards remain visible.</p>}
      <p className="sr-only" aria-live="polite" aria-atomic="true">{announcement}</p>
      <DndProvider backend={HTML5Backend}>
        <ul ref={list} tabIndex={-1} aria-label="Feed cards" className="content-grid">
          {cards.map((item, index) => (
            <ReorderableContentCard key={item.id} items={cards} index={index}
              context={context} move={move} editing={editing && !limited}
              order={saved ?? null} reduced={reduced} />
          ))}
        </ul>
      </DndProvider>
    </>
  );
}
