import { expect, it } from "vitest";
import { sampleFeed } from "@/features/feed/fixtures";
import { feedArgs, topics } from "@/features/feed/preferences";
import { mergeOrder, moveCard, orderedItems } from "@/features/ordering/order";
import {
  clearOrders, maxContexts, maxOrderSize, orderKey, resetOrder, selectOrder, setOrder,
} from "@/features/ordering/ordering-slice";
import { makeStore } from "@/store/store";

const [a, b, c, d] = sampleFeed;
const context = orderKey(feedArgs("all", "science", ["news", "movie"], [topics.movies, topics.science]));
const other = orderKey(feedArgs("movie", "science", ["movie"], []));

it("preserves first occurrences, skips missing IDs and appends new items without mutating inputs", () => {
  const items = Object.freeze([a, b, c, { ...b, title: "duplicate" }, d]);
  const saved = Object.freeze([c.id, "missing", a.id, c.id]);
  expect(orderedItems(items)).toEqual([a, b, c, d]);
  const ordered = orderedItems(items, saved);
  expect(ordered).toEqual([c, a, b, d]);
  expect(ordered[2]).toBe(b);
  expect(orderedItems([b, a, d], saved)).toEqual([a, b, d]);
});

it("resolves moves by current ID and rejects missing, self and foreign targets or sources", () => {
  const cards = Object.freeze([a, b, c]);
  const source = { context, id: a.id };
  expect(moveCard(cards, context, source, c.id)?.ids).toEqual([b.id, c.id, a.id]);
  expect(moveCard(cards, context, source, a.id)).toBeUndefined();
  expect(moveCard(cards, context, source, d.id)).toBeUndefined();
  expect(moveCard([b, c], context, source, b.id)).toBeUndefined();
  expect(moveCard(cards, other, source, b.id)).toBeUndefined();
});

it("keys only effective canonical feed preferences", () => {
  const key = (args: Parameters<typeof feedArgs>) => orderKey(feedArgs(...args));
  expect(key(["all", "science", ["movie", "news"], [topics.science, topics.movies]])).toBe(context);
  expect(key(["all", "business", ["movie", "news"], [topics.science, topics.movies]])).not.toBe(context);
  expect(key(["all", "science", ["movie", "news"], []])).not.toBe(context);
  expect(key(["all", "science", ["news"], [topics.movies, topics.science]])).not.toBe(context);
  expect(key(["movie", "business", ["news"], [topics.movies]])).toBe(other);
  expect(key(["social", "business", ["news"], []])).not.toBe(other);
});

it("keeps contexts and stores independent through reset and clear", () => {
  const store = makeStore();
  const ids = [b.id, a.id];
  store.dispatch(setOrder({ context, ids }));
  store.dispatch(setOrder({ context: other, ids }));
  expect(makeStore().getState().ordering.orders).toEqual({});
  store.dispatch(resetOrder(context));
  expect(selectOrder(store.getState(), context)).toBeUndefined();
  expect(selectOrder(store.getState(), other)).toEqual(ids);
  store.dispatch(clearOrders());
  expect(store.getState().ordering.orders).toEqual({});
});

it("rejects invalid sequences atomically and evicts the least recently edited context", () => {
  const store = makeStore();
  const save = (context: string, ids = [a.id, b.id]) => store.dispatch(setOrder({ context, ids }));
  save(context);
  save(other);
  for (let i = 2; i < maxContexts; i++) save(JSON.stringify([i]));
  save(context, [b.id, a.id]);
  for (const ids of [[], [" "], [a.id, a.id], Array.from({ length: maxOrderSize + 1 }, (_, i) => String(i))]) {
    save(context, ids);
  }
  save('["next"]');
  expect(Object.keys(store.getState().ordering.orders)).toHaveLength(maxContexts);
  expect(selectOrder(store.getState(), context)).toEqual([b.id, a.id]);
  expect(selectOrder(store.getState(), other)).toBeUndefined();
});

it("fills visible slots once and appends new IDs without mutating either sequence", () => {
  const saved = Object.freeze(["D", "B", "unknown", "A", "D"]);
  const visible = Object.freeze(["A", "A", "new", "B"]);
  expect(mergeOrder(undefined, visible)).toEqual(["A", "new", "B"]);
  const merged = mergeOrder(saved, visible);
  expect(merged).toEqual(["D", "A", "unknown", "new", "B"]);
  expect(mergeOrder(merged, ["B", "A"])).toEqual(["D", "B", "unknown", "new", "A"]);
});

it("reserves space for visible IDs before retaining the earliest unavailable IDs", () => {
  const saved = Array.from({ length: maxOrderSize }, (_, i) => String(i));
  expect(mergeOrder(saved, ["new", "0"])).toEqual(["new", ...saved.slice(1, -1), "0"]);
});
