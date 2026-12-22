import { createSlice } from "@reduxjs/toolkit";

import type { AppThunk } from "#/shared/store";
import { addAppListener } from "#/shared/store/listener";

export type BannerTone = "standard" | "error";

export type BannerSound = "notification" | "error" | "none";

export interface BannerAction {
  label: string;
}

export interface BannerActionWithHandler extends BannerAction {
  /** Runs when the button is chosen, after the banner is removed. */
  onClick?: () => void;
}

/** One or two text buttons, in reading order. Put the primary action last. */
export type BannerActions =
  | readonly [BannerActionWithHandler]
  | readonly [BannerActionWithHandler, BannerActionWithHandler];

export interface BannerOptions {
  message: string;
  /**
   * A Material Symbol name shown on a circular backdrop before the message. Register the name in
   * `vite/known-symbols.ts` unless it is already registered.
   */
  icon?: string;
  /** `error` colours the icon backdrop for failures. Defaults to `"standard"`. */
  tone?: BannerTone;
  /**
   * The banner's buttons. Choosing any of them removes the banner. Without actions, the banner
   * shows a single "Dismiss" button.
   */
  actions?: BannerActions;
  /** Sound played when the banner is first shown. Defaults to `"notification"`. */
  sound?: BannerSound;
}

export interface BannerMessage {
  id: string;
  message: string;
  icon?: string;
  tone: BannerTone;
  /** Button labels in reading order; empty for the default dismiss button. */
  actions: Array<BannerAction>;
  sound: BannerSound;
}

export interface BannerActionedPayload {
  id: string;
  /** The chosen button's index in `actions`. */
  index: number;
}

const initialState: Array<BannerMessage> = [];

export const bannerSlice = createSlice({
  name: "banner",
  initialState,
  reducers: (create) => ({
    bannerAdded: create.reducer<BannerMessage>((state, action) => {
      state.push(action.payload);
    }),
    /** The user chose one of the banner's buttons. */
    bannerActioned: create.reducer<BannerActionedPayload>((state, action) =>
      state.filter((banner) => banner.id !== action.payload.id),
    ),
    /** The banner's owner removed it, for example because its condition resolved. */
    bannerRemoved: create.reducer<string>((state, action) =>
      state.filter((banner) => banner.id !== action.payload),
    ),
    bannersCleared: create.reducer(() => []),
  }),
  selectors: {
    selectBanners: (state) => state,
    selectQueuedBanner: (state) => state[0],
  },
});

export const { bannerAdded, bannerActioned, bannerRemoved, bannersCleared } = bannerSlice.actions;
export const { selectBanners, selectQueuedBanner } = bannerSlice.selectors;

function assertLabel(label: string) {
  if (!label.trim()) {
    throw new TypeError("Banner messages and button labels must not be empty.");
  }
}

/** Queues a banner and returns its ID, which its owner can pass to `bannerRemoved`. */
export const showBanner =
  (options: string | BannerOptions): AppThunk<string> =>
  (dispatch) => {
    const input: BannerOptions = typeof options === "string" ? { message: options } : options;
    assertLabel(input.message);
    const actions = input.actions ?? [];
    for (const action of actions) assertLabel(action.label);

    const id = crypto.randomUUID();
    if (actions.some((action) => action.onClick)) {
      dispatch(
        addAppListener({
          predicate: (action) =>
            (bannerActioned.match(action) && action.payload.id === id) ||
            (bannerRemoved.match(action) && action.payload === id) ||
            bannersCleared.match(action),
          effect: (action, api) => {
            api.unsubscribe();
            if (bannerActioned.match(action)) actions[action.payload.index]?.onClick?.();
          },
        }),
      );
    }

    dispatch(
      bannerAdded({
        id,
        message: input.message,
        icon: input.icon,
        tone: input.tone ?? "standard",
        actions: actions.map(({ label }) => ({ label })),
        sound: input.sound ?? "notification",
      }),
    );
    return id;
  };
