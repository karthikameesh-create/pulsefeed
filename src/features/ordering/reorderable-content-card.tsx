"use client";

import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, GripVertical } from "lucide-react";
import { useEffect, useLayoutEffect, useRef, type RefObject } from "react";
import { useDrag, useDrop } from "react-dnd";
import { ContentCard } from "@/components/content/content-card";
import type { ContentItem } from "@/types/content";
import type { DragCard } from "./order";

const cardType = "pulsefeed/card";

interface CardProps {
  items: readonly ContentItem[];
  index: number;
  context: string;
  move: (source: DragCard, target: string) => void;
}

export function ReorderableContentCard({ editing, order, reduced, ...props }: CardProps & {
  editing: boolean;
  order: readonly string[] | null;
  reduced: boolean;
}) {
  const row = useRef<HTMLLIElement>(null);
  return (
    <motion.li ref={row} layout="position" layoutDependency={order}
      transition={{ layout: reduced ? { type: false } : { duration: 0.27, ease: "easeOut" } }}>
      {editing && <OrderControls {...props} row={row} />}
      <ContentCard item={props.items[props.index]} editing={editing} />
    </motion.li>
  );
}

function OrderControls({ items, index, context, move, row }: CardProps & {
  row: RefObject<HTMLLIElement | null>;
}) {
  const { id, title } = items[index];
  const handle = useRef<HTMLSpanElement>(null);
  const focusAfterMove = useRef<HTMLButtonElement | null>(null);
  const [{ dragging, sourceId }, drag, preview] = useDrag(() => ({
    type: cardType,
    item: { id, context },
    collect: monitor => ({ dragging: monitor.isDragging(), sourceId: monitor.getHandlerId() }),
  }), [id, context]);
  const [{ highlighted, targetId }, drop] = useDrop(() => ({
    accept: cardType,
    canDrop: (source: DragCard) => source.context === context && source.id !== id &&
      items.some(item => item.id === source.id),
    drop: (source: DragCard) => { move(source, id); },
    collect: monitor => ({
      highlighted: monitor.isOver() && monitor.canDrop(),
      targetId: monitor.getHandlerId(),
    }),
  }), [context, id, items, move]);

  // Connect after React attaches the parent list item ref. Only Motion writes transforms.
  useEffect(() => {
    drag(handle.current);
    preview(row.current);
    drop(row.current);
    return () => {
      drag(null);
      preview(null);
      drop(null);
    };
  }, [drag, preview, drop, row]);

  useLayoutEffect(() => {
    const button = focusAfterMove.current;
    if (!button) return;
    focusAfterMove.current = null;
    // At a boundary the original button becomes disabled.
    (button.disabled ? row.current?.querySelector<HTMLButtonElement>("button:enabled") : button)?.focus();
  }, [index, row]);

  return (
    <div data-target-id={targetId} data-dragging={dragging} data-highlighted={highlighted}
      className="order-controls mb-1 flex flex-wrap items-center gap-1 text-muted">
      <span ref={handle} data-source-id={sourceId} aria-hidden="true" title="Drag to reorder"
        className="mr-auto grid size-11 cursor-grab place-items-center rounded-lg hover:bg-surface-elevated">
        <GripVertical size={20} />
      </span>
      {([-1, 1] as const).map(offset => {
        const target = items[index + offset];
        const Icon = offset < 0 ? ArrowUp : ArrowDown;
        const label = offset < 0 ? "Move earlier" : "Move later";
        return (
          <button key={offset} type="button" disabled={!target} title={label}
            aria-label={`${label}: ${title}`}
            className="grid size-11 cursor-pointer place-items-center rounded-lg hover:bg-surface-elevated disabled:cursor-default disabled:opacity-35"
            onClick={event => {
              focusAfterMove.current = event.currentTarget;
              move({ id, context }, target.id);
            }}>
            <Icon size={18} aria-hidden="true" />
          </button>
        );
      })}
    </div>
  );
}
