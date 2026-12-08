import { createSlice, type PayloadAction } from "@reduxjs/toolkit";

export interface KeysetDetailTransitionSource {
  occurrence: string;
  locationKey: string | undefined;
}

interface UiState {
  exploreFiltersOpen: boolean;
  keysetDetailTransitionSource: KeysetDetailTransitionSource | null;
}

const initialState: UiState = {
  exploreFiltersOpen: false,
  keysetDetailTransitionSource: null,
};

export const uiSlice = createSlice({
  name: "ui",
  initialState,
  reducers: {
    exploreFiltersToggled(state) {
      state.exploreFiltersOpen = !state.exploreFiltersOpen;
    },
    exploreFiltersOpenChanged(state, action: PayloadAction<boolean>) {
      state.exploreFiltersOpen = action.payload;
    },
    keysetDetailTransitionSourceChanged(
      state,
      action: PayloadAction<KeysetDetailTransitionSource | null>,
    ) {
      state.keysetDetailTransitionSource = action.payload;
    },
  },
  selectors: {
    selectExploreFiltersOpen: (state) => state.exploreFiltersOpen,
    selectKeysetDetailTransitionSource: (state) => state.keysetDetailTransitionSource,
  },
});

export const {
  exploreFiltersToggled,
  exploreFiltersOpenChanged,
  keysetDetailTransitionSourceChanged,
} = uiSlice.actions;
export const { selectExploreFiltersOpen, selectKeysetDetailTransitionSource } = uiSlice.selectors;
