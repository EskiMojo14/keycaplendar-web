import { isCommonAssetRequest } from "msw";
import {
  HttpNetworkFrame,
  WebSocketNetworkFrame,
  type DefineNetworkOptions,
} from "msw/experimental";
import { network } from "virtual:msw";
type UnhandledFrameCallback = NonNullable<DefineNetworkOptions<[]>["onUnhandledFrame"]>;

/**
 * Pass unmocked requests and WebSocket connections to the app's own host (e.g. server functions, Vite HMR)
 * and static assets (including Google Fonts) through quietly; warn about anything else.
 */
export function bypassLocalRequests(appUrl: string): UnhandledFrameCallback {
  const { host } = new URL(appUrl);

  return ({ frame, defaults }) => {
    if (frame instanceof HttpNetworkFrame) {
      const { request } = frame.data;
      const url = new URL(request.url);

      if (
        url.host === host ||
        url.hostname === "fonts.gstatic.com" ||
        isCommonAssetRequest(request)
      ) {
        return;
      }
    }

    if (frame instanceof WebSocketNetworkFrame && frame.data.connection.client.url.host === host) {
      return;
    }

    defaults.warn();
  };
}
// a reusable util so we can later add global handlers if we need
export function enableMsw() {
  return network.enable();
}
