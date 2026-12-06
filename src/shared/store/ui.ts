import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export const uiSlice = createSlice({
  name: "ui",
  initialState: { exploreFiltersOpen: false },
  reducers: {
    exploreFiltersToggled(state) {
      state.exploreFiltersOpen = !state.exploreFiltersOpen;
    },
    exploreFiltersOpenChanged(state, action: PayloadAction<boolean>) {
      state.exploreFiltersOpen = action.payload;
    },
  },
  selectors: {
    selectExploreFiltersOpen: (state) => state.exploreFiltersOpen,
  },
});

export const { exploreFiltersToggled, exploreFiltersOpenChanged } = uiSlice.actions;
export const { selectExploreFiltersOpen } = uiSlice.selectors;
