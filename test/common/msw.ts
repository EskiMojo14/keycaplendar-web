import { isCommonAssetRequest } from "msw";
import {
  HttpNetworkFrame,
  WebSocketNetworkFrame,
  type DefineNetworkOptions,
} from "msw/experimental";
import { network } from "virtual:msw";
type UnhandledFrameCallback = NonNullable<DefineNetworkOptions<[]>["onUnhandledFrame"]>;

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
// a reusable util so we can later add global handlers if we need
export function enableMsw() {
  return network.enable();
}
