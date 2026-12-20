import { createAction } from "@reduxjs/toolkit";

import type { DehydratedReduxOpts } from "./router";

export const hydrated = createAction<DehydratedReduxOpts>("router/hydrated");

/**
 * Dispatched when a navigation starts loading a different page: its deepest matched route changes.
 * Changing only params or search, such as switching Explore tabs, stays on the same page.
 */
export const pageLeft = createAction("router/pageLeft");
