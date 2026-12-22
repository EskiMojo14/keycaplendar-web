import { http, HttpResponse, isCommonAssetRequest } from "msw";
import {
  HttpNetworkFrame,
  NetworkReadyState,
  WebSocketNetworkFrame,
  type DefineNetworkOptions,
} from "msw/experimental";
import { network } from "virtual:msw";

import { hexToExtendedColorStylesheet } from "#/shared/lib/palette/extended-color-stylesheet";
import { hexToHarmonizedColorStylesheet } from "#/shared/lib/palette/harmonized-color-stylesheet";
import { hexToPaletteStylesheet, isPaletteHex } from "#/shared/lib/palette/palette-stylesheet";

type UnhandledFrameCallback = NonNullable<DefineNetworkOptions<[]>["onUnhandledFrame"]>;

const paletteStylesheetHandler = http.get("/palettes/v1/:hex.css", ({ params }) => {
  const { hex } = params;
  if (typeof hex !== "string" || !isPaletteHex(hex)) return new HttpResponse(null, { status: 404 });

  const stylesheet = hexToPaletteStylesheet(hex);
  return new HttpResponse(stylesheet, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
});

const twoSeedPaletteStylesheetHandler = http.get(
  "/palettes/v1/:seed/:tertiary.css",
  ({ params }) => {
    const { seed, tertiary } = params;
    if (
      typeof seed !== "string" ||
      typeof tertiary !== "string" ||
      !isPaletteHex(seed) ||
      !isPaletteHex(tertiary)
    ) {
      return new HttpResponse(null, { status: 404 });
    }

    const stylesheet = hexToPaletteStylesheet(seed, tertiary);
    return new HttpResponse(stylesheet, {
      headers: { "Content-Type": "text/css; charset=utf-8" },
    });
  },
);

const extendedColorStylesheetHandler = http.get("/extended-colors/v1/:hex.css", ({ params }) => {
  const { hex } = params;
  if (typeof hex !== "string" || !isPaletteHex(hex)) return new HttpResponse(null, { status: 404 });

  const stylesheet = hexToExtendedColorStylesheet(hex);
  return new HttpResponse(stylesheet, {
    headers: { "Content-Type": "text/css; charset=utf-8" },
  });
});

const harmonizedColorStylesheetHandler = http.get(
  "/harmonized-colors/v1/:hex.css",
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

export function enableMsw() {
  if (network.readyState === NetworkReadyState.DISABLED)
    network.configure({
      context: { quiet: true },
      handlers: [
        paletteStylesheetHandler,
        twoSeedPaletteStylesheetHandler,
        extendedColorStylesheetHandler,
        harmonizedColorStylesheetHandler,
      ],
    });
  return network.enable();
}
