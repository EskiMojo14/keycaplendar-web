import { isRedirect } from "@tanstack/react-router";
import { createServerEntry } from "@tanstack/react-start/server";
import * as v from "valibot";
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
  if (!isRedirect(response)) throw new Error("The callback did not redirect.");
  const { redirect: retryDestination } = v.parse(
    v.object({ redirect: v.string() }),
    response.options.search,
  );

  expect(response.status).toBe(302);
  expect(response.options.to).toBe("/sign-in");
  expect(getReturnDestination(retryDestination, callback).href).toBe(expected);
  expect(encodeURIComponent(retryDestination).length).toBeLessThanOrEqual(3800);
});
