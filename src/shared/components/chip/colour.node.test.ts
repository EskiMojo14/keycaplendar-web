import { expect, test } from "vite-plus/test";

import { ColourChip } from ".";

test("rejects colours that cannot be served by the extended-colour endpoint", () => {
  expect(() => ColourChip({ hex: "#fff", children: "White" })).toThrow(RangeError);
  expect(() => ColourChip({ hex: "#FF0000", children: "Red" })).toThrow(RangeError);
});
