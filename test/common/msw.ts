import { http, HttpResponse, isCommonAssetRequest, type AnyHandler } from "msw";
import {
  HttpNetworkFrame,
  NetworkReadyState,
  WebSocketNetworkFrame,
  type DefineNetworkOptions,
} from "msw/experimental";
import { network } from "virtual:msw";

import { hexToExtendedColorStylesheet } from "#/shared/lib/palette/extended-color-stylesheet";
import { hexToHarmonizedColorStylesheet } from "#/shared/lib/palette/harmonized-color-stylesheet";
import { palettesPath } from "#/shared/lib/palette/palette-link";
import { paletteStylesheetResponse } from "#/shared/lib/palette/palette-response";
import { isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";
import { code } from "#/utils";

type UnhandledFrameCallback = NonNullable<DefineNetworkOptions<[]>["onUnhandledFrame"]>;

const paletteStylesheetHandlers = [
  http.get<{ style: string; hex: string }>(`${palettesPath}/:style/:hex.css`, ({ params }) =>
    paletteStylesheetResponse(params),
  ),
  http.get<{ style: string; hex: string }>(
    `${palettesPath}/:style/preserved/:hex.css`,
    ({ params }) => paletteStylesheetResponse({ ...params, preservePrimaryChroma: true }),
  ),
  http.get<{ style: string; seed: string; tertiary: string }>(
    `${palettesPath}/:style/:seed/:tertiary.css`,
    ({ params }) =>
      paletteStylesheetResponse({
        style: params.style,
        hex: params.seed,
        tertiaryHex: params.tertiary,
      }),
  ),
  http.get<{ style: string; seed: string; tertiary: string }>(
    `${palettesPath}/:style/preserved/:seed/:tertiary.css`,
    ({ params }) =>
      paletteStylesheetResponse({
        style: params.style,
        hex: params.seed,
        tertiaryHex: params.tertiary,
        preservePrimaryChroma: true,
      }),
  ),
];

const extendedColorStylesheetHandler = http.get("/extended-colors/v1/:hex.css", ({ params }) => {
  const { hex } = params;
  if (typeof hex !== "string" || !isPaletteHex(hex)) return new HttpResponse(null, { status: 404 });

  const stylesheet = hexToExtendedColorStylesheet(hex);
  return new HttpResponse(stylesheet, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
});

const harmonizedColorStylesheetHandler = http.get(
  "/harmonized-colors/v2/:hex.css",
  ({ params }) => {
    const { hex } = params;
    if (typeof hex !== "string" || !isPaletteHex(hex)) {
      return new HttpResponse(null, { status: 404 });
    }

    const stylesheet = hexToHarmonizedColorStylesheet(hex);
    return new HttpResponse(stylesheet, {
      headers: { "Content-Type": "text/css; charset=utf-8" },
    });
  },
);

const placeholderImage = code.html`<svg xmlns="http://www.w3.org/2000/svg" width="1" height="1"></svg>`;

/**
 * Answer images from other hosts, such as fixture thumbnails, with a local placeholder.
 * A passed-through request that never settles keeps the Service Worker from closing the
 * client, so `network.disable()` would hang until the hook times out.
 */
export const externalImageHandler = http.get(
  ({ request }) =>
    new URL(request.url).origin !== location.origin &&
    (request.headers.get("accept")?.startsWith("image/") ?? false),
  () =>
    new HttpResponse(placeholderImage, {
      headers: { "Content-Type": "image/svg+xml" },
    }),
);

export const devAppUrls = [
  "http://localhost:3000",
  "http://localhost:3001",
  "http://localhost:5173",
  "http://127.0.0.1:3001",
];

/**
 * Pass unmocked requests and WebSocket connections to the app's own host (e.g. server functions, Vite HMR)
 * and static assets (including Google Fonts) through quietly; warn about anything else.
 */
export function bypassLocalRequests(appUrls: ReadonlyArray<string>): UnhandledFrameCallback {
  const hosts = new Set(appUrls.map((appUrl) => new URL(appUrl).host));

  return ({ frame, defaults }) => {
    if (frame instanceof HttpNetworkFrame) {
      const { request } = frame.data;
      const url = new URL(request.url);

      if (
        hosts.has(url.host) ||
        url.hostname === "fonts.gstatic.com" ||
        isCommonAssetRequest(request)
      ) {
        return;
      }
    }

    if (
      frame instanceof WebSocketNetworkFrame &&
      hosts.has(frame.data.connection.client.url.host)
    ) {
      return;
    }

    defaults.warn();
  };
}

interface EnableMswOptions {
  /** Handlers to keep alongside the palette stylesheet handlers. */
  handlers?: ReadonlyArray<AnyHandler>;
}

export function enableMsw({ handlers = [] }: EnableMswOptions = {}) {
  if (network.readyState === NetworkReadyState.DISABLED)
    network.configure({
      context: { quiet: true },
      handlers: [
        ...paletteStylesheetHandlers,
        extendedColorStylesheetHandler,
        harmonizedColorStylesheetHandler,
        ...handlers,
      ],
    });
  return network.enable();
}
