import { createAction, createReducer } from "@reduxjs/toolkit";
import { normalizeQuery, validQuery } from "./query";

export const submitSearch = createAction<string>("search/submit");
export const searchReducer = createReducer("", builder => {
  builder.addCase(submitSearch, (_, { payload }) => validQuery(payload) ? normalizeQuery(payload) : "");
});
