import { maxOrderSize, mergeOrder } from "./order";
import { restoreSnapshot } from "../persistence/restore";
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import type { FeedArgs } from "../feed/preferences";

export const maxContexts = 24;
export { maxOrderSize };

export function orderKey({ type, category, sources, interests }: FeedArgs) {
  return JSON.stringify([type, category, sources, interests]);
}

interface OrderingState {
  orders: Record<string, string[]>;
}

const initialState: OrderingState = { orders: {} };
const ordering = createSlice({
  name: "ordering",
  initialState,
  extraReducers: builder => {
    builder.addCase(restoreSnapshot, (state, { payload }) => {
      state.orders = Object.fromEntries(payload.ordering);
    });
  },
  reducers: {
    setOrder(state, { payload }: PayloadAction<{ context: string; ids: string[] }>) {
      const { context, ids } = payload;
      if (!context.startsWith("[") || !ids.length || ids.length > maxOrderSize ||
          ids.some(id => typeof id !== "string" || !id.trim()) ||
          new Set(ids).size !== ids.length) return;

      const merged = mergeOrder(state.orders[context], ids);
      // Tuple keys are non-numeric, so insertion order tracks the last edit.
      delete state.orders[context];
      const keys = Object.keys(state.orders);
      if (keys.length >= maxContexts) delete state.orders[keys[0]];
      state.orders[context] = merged;
    },
    resetOrder(state, { payload }: PayloadAction<string>) {
      delete state.orders[payload];
    },
    clearOrders: () => initialState,
  },
});

export const { setOrder, resetOrder, clearOrders } = ordering.actions;
export const orderingReducer = ordering.reducer;
export function selectOrder(state: { ordering: OrderingState }, context: string) {
  return state.ordering.orders[context];
}
