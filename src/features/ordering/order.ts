import type { ContentItem } from "@/types/content";

export const maxOrderSize = 2000;

// Keep absent cards in their slots. Reserve space for every visible card first.
export function mergeOrder(previous: readonly string[] = [], reordered: readonly string[]) {
  const visible = new Set(reordered);
  const ids = [...visible];
  let spare = maxOrderSize - ids.length;
  let next = 0;
  const merged: string[] = [];
  for (const id of new Set(previous)) {
    if (visible.has(id)) merged.push(ids[next++]);
    else if (spare > 0) {
      merged.push(id);
      spare--;
    }
  }
  return merged.concat(ids.slice(next));
}

export function orderedItems(items: readonly ContentItem[], saved: readonly string[] = []) {
  const remaining = new Map<string, ContentItem>();
  for (const item of items) {
    if (!remaining.has(item.id)) remaining.set(item.id, item);
  }
  const result: ContentItem[] = [];
  for (const id of saved) {
    const item = remaining.get(id);
    if (item) {
      result.push(item);
      remaining.delete(id);
    }
  }
  return result.concat([...remaining.values()]);
}

export interface DragCard {
  context: string;
  id: string;
}

// Insert at the target's current position, in either direction.
export function moveCard(items: readonly ContentItem[], context: string, source: DragCard, target: string) {
  if (source.context !== context || source.id === target) return;
  const ids = items.map(item => item.id);
  const from = ids.indexOf(source.id);
  const to = ids.indexOf(target);
  if (from < 0 || to < 0) return;
  ids.splice(from, 1);
  ids.splice(to, 0, source.id);
  return { ids, position: to + 1, title: items[from].title };
}
