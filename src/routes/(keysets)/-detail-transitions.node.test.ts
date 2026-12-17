import { expect, test } from "vite-plus/test";

import { detailKeysetId } from "./-detail-transitions";

test("treats an undecodable keyset path segment as no transition match", () => {
  expect(detailKeysetId("/keysets/%E0%A4%A")).toBeUndefined();
});
