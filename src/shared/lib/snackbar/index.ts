import { createSlice } from "@reduxjs/toolkit";

import type { AppThunk } from "#/shared/store";
import { hydrated } from "#/shared/store/actions";
import { addAppListener } from "#/shared/store/listener";

export interface SnackbarAction {
  label: string;
}

export interface SnackbarActionWithHandler extends SnackbarAction {
  onClick: () => void;
}

type SnackbarSerialize =
  | {
      serialize?: false;
      action?: SnackbarActionWithHandler;
    }
  | {
      serialize: true;
      action?: never;
    };

export type SnackbarSound = "notification" | "error" | "none";

export interface SnackbarOptions {
  message: string;
  duration?: number | null;
  showCloseButton?: boolean;
  /** Sound played when the message is first shown. Defaults to `"notification"`. */
  sound?: SnackbarSound;
}

export interface SnackbarMessage extends SnackbarOptions {
  id: string;
  duration: number | null;
  showCloseButton: boolean;
  sound: SnackbarSound;
  action?: SnackbarAction;
  serialize: boolean;
}

const initialState: Array<SnackbarMessage> = [];

export const snackbarSlice = createSlice({
  name: "snackbar",
  initialState,
  reducers: (create) => ({
    snackbarAdded: create.reducer<SnackbarMessage>((state, action) => {
      state.push(action.payload);
    }),
    snackbarActioned: create.reducer<string>((state, action) =>
      state.filter((message) => message.id !== action.payload),
    ),
    snackbarDismissed: create.reducer<string>((state, action) =>
      state.filter((message) => message.id !== action.payload),
    ),
    snackbarsCleared: create.reducer(() => []),
  }),
  selectors: {
    selectSnackbars: (state) => state,
    selectQueuedSnackbar: (state) => state[0],
    selectSerializeableSnackbars: (state) => state.filter((message) => message.serialize),
  },
  extraReducers(builder) {
    builder.addCase(hydrated, (state, { payload }) => {
      state.push(...payload.state.snackbars);
    });
  },
});

export const { snackbarAdded, snackbarActioned, snackbarDismissed, snackbarsCleared } =
  snackbarSlice.actions;
export const { selectSnackbars, selectQueuedSnackbar, selectSerializeableSnackbars } =
  snackbarSlice.selectors;

export function validateSnackbarOptions(options: SnackbarOptions) {
  if (!options.message.trim()) {
    throw new TypeError("Snackbar messages and action labels must not be empty.");
  }

  const { duration } = options;
  if (
    duration !== undefined &&
    duration !== null &&
    (!Number.isFinite(duration) || duration < 4000 || duration > 10_000)
  ) {
    throw new RangeError("Snackbar duration must be between 4000 and 10000 ms, or null.");
  }
}

export const showSnackbar =
  (options: string | (SnackbarOptions & SnackbarSerialize)): AppThunk<string> =>
  (dispatch) => {
    const input: SnackbarOptions & SnackbarSerialize =
      typeof options === "string" ? { message: options } : options;
    const duration = input.duration === undefined ? (input.action ? null : 5000) : input.duration;

    if (input.action && !input.action.label.trim()) {
      throw new TypeError("Snackbar messages and action labels must not be empty.");
    }
    validateSnackbarOptions(input);

    const id = crypto.randomUUID();
    const handler = input.action?.onClick;
    if (handler) {
      dispatch(
        addAppListener({
          predicate: (action) =>
            (snackbarActioned.match(action) && action.payload === id) ||
            (snackbarDismissed.match(action) && action.payload === id) ||
            snackbarsCleared.match(action),
          effect: (action, api) => {
            api.unsubscribe();
            if (snackbarActioned.match(action)) handler();
          },
        }),
      );
    }

    const message: SnackbarMessage = {
      id,
      message: input.message,
      duration,
      showCloseButton: duration === null || input.showCloseButton === true,
      sound: input.sound ?? "notification",
      action: input.action ? { label: input.action.label } : undefined,
      serialize: input.serialize === true,
    };
    dispatch(snackbarAdded(message));
    return id;
  };
