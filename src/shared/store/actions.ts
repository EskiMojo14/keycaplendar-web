import { createAction } from "@reduxjs/toolkit";

import type { DehydratedReduxOpts } from "./router";

export const hydrated = createAction<DehydratedReduxOpts>("router/hydrated");
