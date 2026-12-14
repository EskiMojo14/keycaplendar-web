import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { expect, test } from "vite-plus/test";

import { ExternalLinkIconButton, IconButton } from ".";

test("icon controls reject blank tooltips", () => {
  expect(() => renderToString(createElement(IconButton, { icon: null, tooltip: "" }))).toThrow(
    "Icon buttons require a non-empty tooltip",
  );
  expect(() =>
    renderToString(createElement(ExternalLinkIconButton, { icon: null, tooltip: "  " })),
  ).toThrow("Icon buttons require a non-empty tooltip");
});
