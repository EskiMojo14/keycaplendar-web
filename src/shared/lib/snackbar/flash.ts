import { createServerOnlyFn } from "@tanstack/react-start";
import {
  deleteCookie,
  getCookie,
  getRequest,
  setCookie,
  setResponseHeader,
} from "@tanstack/react-start/server";
import * as v from "valibot";

import type { AppStore } from "#/shared/store";

import type { SnackbarOptions } from ".";
import { showSnackbar, validateSnackbarOptions } from ".";

export const flashCookieName = "snackbar-flash";
const cookieName = flashCookieName;
const maxCookieValueLength = 3800;
const cookieOptions = { httpOnly: true, sameSite: "lax", path: "/", maxAge: 60 } as const;
const speculativePurpose = /prefetch|prerender/i;

const flashSchema = v.array(
  v.strictObject({
    destination: v.string(),
    options: v.strictObject({
      message: v.string(),
      duration: v.optional(v.nullable(v.number())),
      showCloseButton: v.optional(v.boolean()),
      sound: v.optional(v.picklist(["notification", "error", "none"])),
    }),
  }),
);
type FlashMessage = v.InferOutput<typeof flashSchema>[number];

export interface SnackbarFlashOptions extends SnackbarOptions {
  action?: never;
  serialize?: never;
}

interface FlashRequestState {
  incoming: Array<FlashMessage>;
  added: Array<FlashMessage>;
}

// A response cookie is not visible in the request cookie until the next request.
const requestStates = new WeakMap<Request, FlashRequestState>();

function readMessages(): Array<FlashMessage> {
  const value = getCookie(cookieName);
  if (!value) return [];

  let parsed: unknown;
  try {
    parsed = JSON.parse(value);
  } catch (error) {
    if (!(error instanceof SyntaxError)) throw error;
    console.warn("Discarding malformed snackbar flash cookie.");
    deleteCookie(cookieName, cookieOptions);
    setResponseHeader("Cache-Control", "private, no-store");
    return [];
  }

  const result = v.safeParse(flashSchema, parsed);
  if (result.success) {
    try {
      for (const message of result.output) validateSnackbarOptions(message.options);
      return result.output;
    } catch (error) {
      if (!(error instanceof TypeError || error instanceof RangeError)) throw error;
    }
  }
  console.warn("Discarding invalid snackbar flash cookie.");
  deleteCookie(cookieName, cookieOptions);
  setResponseHeader("Cache-Control", "private, no-store");
  return [];
}

function getFlashState(request: Request): FlashRequestState {
  const existing = requestStates.get(request);
  if (existing) return existing;

  const state = { incoming: readMessages(), added: [] };
  requestStates.set(request, state);
  return state;
}

function writeMessages(messages: Array<FlashMessage>) {
  const value = JSON.stringify(messages);
  if (encodeURIComponent(value).length > maxCookieValueLength) {
    throw new RangeError("Snackbar flash messages exceed the cookie size limit.");
  }

  const secure = new URL(getRequest().url).protocol === "https:";
  if (messages.length) {
    setCookie(cookieName, value, { ...cookieOptions, secure });
  } else {
    deleteCookie(cookieName, { ...cookieOptions, secure });
  }
  setResponseHeader("Cache-Control", "private, no-store");
}

export const flashSnackbar = createServerOnlyFn(
  (destination: string, input: string | SnackbarFlashOptions) => {
    const request = getRequest();
    const requestUrl = new URL(request.url);
    const destinationUrl = new URL(destination, requestUrl);
    if (destinationUrl.origin !== requestUrl.origin) {
      throw new TypeError("Snackbar flash destinations must be on the same origin.");
    }

    const options =
      typeof input === "string"
        ? { message: input }
        : {
            message: input.message,
            duration: input.duration,
            showCloseButton: input.showCloseButton,
            sound: input.sound,
          };
    validateSnackbarOptions(options);
    const state = getFlashState(request);
    const destinationPath = destinationUrl.pathname + destinationUrl.search;
    const added = [...state.added, { destination: destinationPath, options }];
    const nextMessages = [...state.incoming, ...added];
    writeMessages(nextMessages);
    state.added = added;
  },
);

export const consumeSnackbarFlash = createServerOnlyFn((store: AppStore) => {
  const request = getRequest();
  const mode = request.headers.get("sec-fetch-mode");
  const purpose = `${request.headers.get("purpose") ?? ""} ${request.headers.get("sec-purpose") ?? ""}`;
  if ((mode && mode !== "navigate") || speculativePurpose.test(purpose)) return;

  const state = getFlashState(request);
  if (!state.incoming.length) return;

  const url = new URL(request.url);
  const destination = url.pathname + url.search;
  const matching = state.incoming.filter((message) => message.destination === destination);
  if (!matching.length) return;

  // Messages added during this request are for a later navigation.
  const remaining = state.incoming.filter((message) => message.destination !== destination);
  writeMessages([...remaining, ...state.added]);
  state.incoming = remaining;
  for (const { options } of matching) {
    store.dispatch(showSnackbar({ ...options, serialize: true }));
  }
});
