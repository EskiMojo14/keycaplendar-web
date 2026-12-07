import { createServerEntry } from "@tanstack/react-start/server";
import { expect, test } from "vite-plus/test";

import { getReturnDestination } from "#/shared/lib/auth/return-destination";

import { Route } from "./callback";

const handlers = Route.options.server?.handlers;
if (!handlers || typeof handlers === "function" || typeof handlers.GET !== "function") {
  throw new Error("The callback GET handler is unavailable.");
}
const callbackHandler = handlers.GET;
const entry = createServerEntry({
  async fetch(request) {
    const response = await callbackHandler({
      request,
      params: {},
      context: undefined,
      pathname: "/auth/callback",
      next: () => {
        throw new Error("The callback did not handle the request.");
      },
    });
    if (!(response instanceof Response)) throw new Error("The callback did not return a response.");
    return response;
  },
});
const callback = new URL("https://app.example/auth/callback");
const longPath = "a".repeat(3790);

test.each([
  [
    "a path, query and fragment",
    "https://app.example//my-sets/favourites?sort=recent#top",
    "https://app.example//my-sets/favourites?sort=recent#top",
  ],
  ["the maximum encoded cookie length", `/.//${longPath}`, `https://app.example//${longPath}`],
])("a failed callback preserves %s on retry", async (_description, destination, expected) => {
  const request = new Request(`${callback.href}?error=access_denied`, {
    headers: { cookie: `sign-in-redirect=${encodeURIComponent(destination)}` },
  });
  const response = await entry.fetch(request);
  const location = response.headers.get("location");
  if (!location) throw new Error("The callback did not redirect.");
  const retryDestination = new URL(location).searchParams.get("redirect");
  if (!retryDestination) throw new Error("The callback did not retain the destination.");

  expect(response.status).toBe(302);
  expect(getReturnDestination(retryDestination, callback).href).toBe(expected);
  expect(encodeURIComponent(retryDestination).length).toBeLessThanOrEqual(3800);
});
