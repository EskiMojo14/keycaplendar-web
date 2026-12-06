import { combineSlices } from "@reduxjs/toolkit";

import { snackbarSlice } from "#/shared/lib/snackbar";

import { uiSlice } from "./ui";

export const rootReducer = combineSlices(snackbarSlice, uiSlice);
