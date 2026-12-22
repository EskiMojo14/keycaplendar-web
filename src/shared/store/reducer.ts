import { combineSlices } from "@reduxjs/toolkit";

import { bannerSlice } from "#/shared/lib/banner";
import { snackbarSlice } from "#/shared/lib/snackbar";

import { uiSlice } from "./ui";

export const rootReducer = combineSlices(bannerSlice, snackbarSlice, uiSlice);
