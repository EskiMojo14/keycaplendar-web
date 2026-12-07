import { expect, test } from "vite-plus/test";

import { createDisposablePromise } from "./disposable-promise";

test("releases pending work when the scope exits with an error", async () => {
  const pendingWork: Array<Promise<void>> = [];

  expect(() => {
    using gate = createDisposablePromise();
    pendingWork.push(gate.promise);
    throw new Error("Test failed");
  }).toThrow("Test failed");

  await expect(pendingWork[0]).resolves.toBeUndefined();
});
