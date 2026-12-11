import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export type Theme = "light" | "dark" | "system";

interface PreferencesState {
  theme: Theme;
}

const initialState: PreferencesState = { theme: "dark" };

const preferencesSlice = createSlice({
  name: "preferences",
  initialState,
  reducers: {
    setTheme(state, action: PayloadAction<Theme>) {
      state.theme = action.payload;
    },
  },
});

export const { setTheme } = preferencesSlice.actions;
export const preferencesReducer = preferencesSlice.reducer;
