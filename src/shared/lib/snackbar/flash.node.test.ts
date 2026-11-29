import { createServerEntry, getResponseHeaders } from "@tanstack/react-start/server";
import { expect, expectTypeOf, test, vi } from "vite-plus/test";

import { makeStore } from "#/shared/store";

import { consumeSnackbarFlash, flashSnackbar } from "./flash";
import { selectSnackbars } from "./index";

function requestWithCookie(url: string, cookie: string, headers?: HeadersInit) {
  const requestHeaders = new Headers(headers);
  requestHeaders.set("cookie", cookie);
  return new Request(url, { headers: requestHeaders });
}

function responseCookie(response: Response) {
  const cookie = response.headers
    .getSetCookie()
    .find((value) => value.startsWith("snackbar-flash="));
  if (!cookie) throw new Error("Expected a snackbar flash cookie.");
  return cookie.slice(0, cookie.indexOf(";"));
}

function responseHeaders() {
  return new Headers([...getResponseHeaders()]);
}

test("queues messages across a redirect and consumes them only at the destination", async () => {
  const store = makeStore();
  const entry = createServerEntry({
    fetch(request) {
      const url = new URL(request.url);
      if (url.pathname === "/submit") {
        flashSnackbar("/live?view=all", "First");
        flashSnackbar("/live?view=all", { message: "Second", duration: null });
        flashSnackbar("/calendar", "Another destination");
        const headers = responseHeaders();
        headers.set("location", "/live?view=all");
        return new Response(null, { status: 303, headers });
      }

      consumeSnackbarFlash(store);
      consumeSnackbarFlash(store);
      return new Response(null, { headers: responseHeaders() });
    },
  });

  const redirect = await entry.fetch(new Request("https://example.test/submit"));
  expect(redirect.status).toBe(303);
  expect(redirect.headers.get("cache-control")).toBe("private, no-store");
  expect(redirect.headers.get("set-cookie")).toContain("HttpOnly");
  expect(redirect.headers.get("set-cookie")).toContain("Secure");
  const cookie = responseCookie(redirect);

  const prefetch = await entry.fetch(
    requestWithCookie("https://example.test/live?view=all", cookie, { purpose: "prefetch" }),
  );
  expect(prefetch.headers.get("set-cookie")).toBeNull();
  const speculative = await entry.fetch(
    requestWithCookie("https://example.test/live?view=all", cookie, { "sec-purpose": "prerender" }),
  );
  expect(speculative.headers.get("set-cookie")).toBeNull();
  const fetchRequest = await entry.fetch(
    requestWithCookie("https://example.test/live?view=all", cookie, { "sec-fetch-mode": "cors" }),
  );
  expect(fetchRequest.headers.get("set-cookie")).toBeNull();
  const otherPage = await entry.fetch(requestWithCookie("https://example.test/live", cookie));
  expect(otherPage.headers.get("set-cookie")).toBeNull();
  expect(selectSnackbars(store.getState())).toEqual([]);

  const destination = await entry.fetch(
    requestWithCookie("https://example.test/live?view=all", cookie, {
      "sec-fetch-mode": "navigate",
    }),
  );
  expect(selectSnackbars(store.getState())).toMatchObject([
    { message: "First", serialize: true },
    { message: "Second", duration: null, showCloseButton: true, serialize: true },
  ]);
  expect(destination.headers.get("cache-control")).toBe("private, no-store");

  const remainingCookie = responseCookie(destination);
  const repeat = await entry.fetch(
    requestWithCookie("https://example.test/live?view=all", remainingCookie),
  );
  expect(repeat.headers.get("set-cookie")).toBeNull();
  const otherDestination = await entry.fetch(
    requestWithCookie("https://example.test/calendar", remainingCookie),
  );
  expect(selectSnackbars(store.getState())).toMatchObject([
    { message: "First" },
    { message: "Second" },
    { message: "Another destination" },
  ]);
  expect(otherDestination.headers.get("set-cookie")).toContain("Max-Age=0");
});

test("keeps messages added during the destination request for a later navigation", async () => {
  const store = makeStore();
  const entry = createServerEntry({
    fetch(request) {
      if (new URL(request.url).pathname === "/submit") {
        flashSnackbar("/live", "Original");
      } else {
        flashSnackbar("/live", "New");
        consumeSnackbarFlash(store);
      }
      return new Response(null, { headers: responseHeaders() });
    },
  });

  const initial = await entry.fetch(new Request("https://example.test/submit"));
  const destination = await entry.fetch(
    requestWithCookie("https://example.test/live", responseCookie(initial)),
  );
  expect(selectSnackbars(store.getState())).toMatchObject([{ message: "Original" }]);
  const next = await entry.fetch(
    requestWithCookie("https://example.test/live", responseCookie(destination)),
  );
  expect(selectSnackbars(store.getState())).toMatchObject([
    { message: "Original" },
    { message: "New" },
  ]);
  expect(responseCookie(next)).toBeTruthy();
});

test("rejects invalid messages, external destinations, and oversized queues", async () => {
  const entry = createServerEntry({
    fetch() {
      expect(() => flashSnackbar("/live", " ")).toThrow(TypeError);
      expect(() => flashSnackbar("/live", { message: "Invalid", duration: 100 })).toThrow(
        RangeError,
      );
      expect(() => flashSnackbar("https://other.test/live", "Invalid")).toThrow(TypeError);
      expect(() => flashSnackbar("/live", "x".repeat(4000))).toThrow(RangeError);
      return new Response(null);
    },
  });
  const response = await entry.fetch(new Request("https://example.test/submit"));
  expect(response.status).toBe(200);
});

test("clears malformed external cookies without breaking the page", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const entry = createServerEntry({
      fetch() {
        consumeSnackbarFlash(makeStore());
        return new Response(null, { headers: responseHeaders() });
      },
    });
    const response = await entry.fetch(
      requestWithCookie("https://example.test/live", "snackbar-flash=not-json"),
    );
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(warn).toHaveBeenCalledOnce();
  } finally {
    warn.mockRestore();
  }
});

test("clears cookies with invalid message options", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  try {
    const entry = createServerEntry({
      fetch() {
        consumeSnackbarFlash(makeStore());
        return new Response(null, { headers: responseHeaders() });
      },
    });
    const invalid = encodeURIComponent(
      JSON.stringify([{ destination: "/live", options: { message: "Invalid", duration: 100 } }]),
    );
    const response = await entry.fetch(
      requestWithCookie("https://example.test/live", `snackbar-flash=${invalid}`),
    );
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
    expect(warn).toHaveBeenCalledOnce();
  } finally {
    warn.mockRestore();
  }
});

test("preserves a new flash when the incoming cookie is malformed", async () => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});
  const store = makeStore();
  try {
    const entry = createServerEntry({
      fetch(request) {
        if (new URL(request.url).pathname === "/submit") {
          flashSnackbar("/live", "Replacement");
        }
        consumeSnackbarFlash(store);
        return new Response(null, { headers: responseHeaders() });
      },
    });
    const response = await entry.fetch(
      requestWithCookie("https://example.test/submit", "snackbar-flash=not-json"),
    );
    expect(warn).toHaveBeenCalledOnce();
    await entry.fetch(requestWithCookie("https://example.test/live", responseCookie(response)));
    expect(selectSnackbars(store.getState())).toMatchObject([{ message: "Replacement" }]);
  } finally {
    warn.mockRestore();
  }
});

test("flash messages cannot include action callbacks", () => {
  type Input = Parameters<typeof flashSnackbar>[1];
  type Action = { label: string; onClick: () => void };
  expectTypeOf<{ message: string; duration: null }>().toExtend<Input>();
  expectTypeOf<{ message: string; action: Action }>().not.toExtend<Input>();
});
