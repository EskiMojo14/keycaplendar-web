import { fromCrossJSON, toJSONAsync, type SerovalNode } from "seroval";
import { network } from "virtual:msw";
import { expect, test } from "vite-plus/test";

import { mockServerFn as mockE2eServerFn, serverFnRef } from "#e2e/fixtures/msw";
import { mockServerFn } from "#test/browser/msw";

const client = Object.assign(async (_options: { data: string }) => "unused", {
  url: "/test-server-function",
  method: "GET" as const,
});

async function request() {
  const payload = await toJSONAsync({ data: "light" });
  const query = new URLSearchParams({ payload: JSON.stringify(payload) });
  const response = await fetch(`${client.url}?${query}`);
  expect(response.headers.get("x-tss-serialized")).toBe("true");
  // The mock server function encodes its response as a Seroval node.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  const node = (await response.json()) as SerovalNode;
  return fromCrossJSON(node, {});
}

test("intercepts a GET server function in browser tests", async () => {
  network.use(mockServerFn(client, (data) => `saved ${data}`));

  await expect(request()).resolves.toEqual({ result: "saved light" });
});

test("intercepts a GET server function through an E2E URL reference", async () => {
  const ref = serverFnRef<typeof client>(client.url);
  network.use(mockE2eServerFn(ref, (data) => `saved ${data}`));

  await expect(request()).resolves.toEqual({ result: "saved light" });
});
