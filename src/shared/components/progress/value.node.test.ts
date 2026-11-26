import { expect, test } from "vite-plus/test";

import { getProgressValue } from "./value";

test.each([0, -1, NaN, Infinity, -Infinity])("rejects an invalid maximum of %s", (max) => {
  expect(() => getProgressValue(undefined, max)).toThrow(RangeError);
});

test.each([NaN, Infinity, -Infinity])("rejects a non-finite progress value of %s", (value) => {
  expect(() => getProgressValue(value, 1)).toThrow(RangeError);
});
