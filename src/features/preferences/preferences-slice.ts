import { restoreSnapshot } from "../persistence/restore";
import { createSlice, type PayloadAction } from "@reduxjs/toolkit";
import { socialCategories, type ContentItem, type NewsCategory, type SocialCategory } from "@/types/content";

export type Theme = "light" | "dark" | "system";
type ContentType = ContentItem["type"];

export interface PreferencesState {
  theme: Theme;
  enabledContentTypes: ContentType[];
  selectedInterests: SocialCategory[];
  preferredNewsCategory: NewsCategory;
}

export const initialState: PreferencesState = {
  theme: "dark",
  enabledContentTypes: ["news", "movie", "social"],
  selectedInterests: [...socialCategories],
  preferredNewsCategory: "technology",
};

const preferencesSlice = createSlice({
  name: "preferences",
  initialState,
  extraReducers: builder => {
    builder.addCase(restoreSnapshot, (state, { payload }) => {
      return payload.preferences;
    });
  },
  reducers: {
    setTheme(state, action: PayloadAction<Theme>) {
      state.theme = action.payload;
    },
    toggleContentType(state, { payload }: PayloadAction<ContentType>) {
      const types = state.enabledContentTypes;
      const index = types.indexOf(payload);
      if (index === -1) types.push(payload);
      else if (types.length > 1) types.splice(index, 1);
    },
    toggleInterest(state, { payload }: PayloadAction<SocialCategory>) {
      const interests = state.selectedInterests;
      const index = interests.indexOf(payload);
      if (index === -1) interests.push(payload);
      else interests.splice(index, 1);
    },
    setPreferredNewsCategory(state, { payload }: PayloadAction<NewsCategory>) {
      state.preferredNewsCategory = payload;
    },
    resetPreferences: () => initialState,
  },
  selectors: {
    selectTheme: state => state.theme,
    selectEnabledContentTypes: state => state.enabledContentTypes,
    selectSelectedInterests: state => state.selectedInterests,
    selectPreferredNewsCategory: state => state.preferredNewsCategory,
  },
});

export const { setTheme, toggleContentType, toggleInterest, setPreferredNewsCategory, resetPreferences } =
  preferencesSlice.actions;
export const { selectTheme, selectEnabledContentTypes, selectSelectedInterests, selectPreferredNewsCategory } =
  preferencesSlice.selectors;
export const preferencesReducer = preferencesSlice.reducer;
