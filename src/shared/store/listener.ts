import { addListener } from "@reduxjs/toolkit";

import type { AppDispatch, ExtraArgument, RootState } from ".";

export const addAppListener = addListener.withTypes<RootState, AppDispatch, ExtraArgument>();
