import { createIsomorphicFn, createMiddleware } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { seenUpdatesCookieName } from "#/shared/constants/updates";
import { authCookieName, isAuthCookie } from "#/shared/lib/auth/current-user";
import { preferenceCookieNames } from "#/shared/lib/preferences";
import { flashCookieName } from "#/shared/lib/snackbar/flash";

const sharedHtmlCacheControl = "public, durable, s-maxage=30, stale-while-revalidate=86400";

function requestCookieNames(request: Request) {
  return (request.headers.get("Cookie") ?? "")
    .split(";")
    .map((cookie) => cookie.split("=")[0]!.trim())
    .filter(Boolean);
}

// Every request cookie that can change a shared document must key the CDN cache.
function sharedHtmlVary() {
  const auth = authCookieName();
  const cookies = [
    ...preferenceCookieNames,
    seenUpdatesCookieName,
    flashCookieName,
    auth,
    `${auth}.0`,
  ];
  return `query, cookie=${cookies.join("|")}`;
}

export function applyHtmlCachePolicy(request: Request, response: Response) {
  if (request.method !== "GET" && request.method !== "HEAD") return;
  if (!response.headers.get("Content-Type")?.startsWith("text/html")) return;
  // Personalised and flash responses already opt out explicitly.
  if (response.headers.has("Cache-Control")) return;

  const shareable =
    response.status === 200 &&
    !response.headers.has("Set-Cookie") &&
    !requestCookieNames(request).some((name) => isAuthCookie(name) || name === flashCookieName);
  if (!shareable) {
    response.headers.set("Cache-Control", "private, no-store");
    return;
  }
  response.headers.set("Cache-Control", "public, max-age=0, must-revalidate");
  response.headers.set("Netlify-CDN-Cache-Control", sharedHtmlCacheControl);
  response.headers.set("Netlify-Vary", sharedHtmlVary());
}

/** Keeps a server render out of shared caches, such as when it shows a recoverable load failure. */
export const preventSharedCaching = createIsomorphicFn()
  .server(() => {
    setResponseHeader("Cache-Control", "private, no-store");
  })
  .client(() => {});

/** Lets Netlify's CDN briefly share signed-out documents, keyed by the cookies they read. */
export const htmlCacheMiddleware = createMiddleware().server(async ({ request, next }) => {
  const result = await next();
  applyHtmlCachePolicy(request, result.response);
  return result;
});
