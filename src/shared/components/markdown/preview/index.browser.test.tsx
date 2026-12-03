import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { MarkdownPreview } from "./index";

test("renders GFM without enabling embedded HTML or unsafe links", async () => {
  await page.render(
    <MarkdownPreview
      value={`## Safe preview

| Kit | Colour |
| --- | --- |
| Base | Peach |

- [x] Chosen

[Unsafe](javascript:alert%281%29)

<button>Injected control</button>
<img src="x" onerror="alert(1)" />
<script>alert(1)</script>`}
    />,
  );
  await expect.element(page.getByRole("heading", { name: "Safe preview" })).toBeVisible();
  await expect.element(page.getByRole("cell", { name: "Peach" })).toBeVisible();
  await expect.element(page.getByRole("checkbox")).toBeChecked();
  await expect.element(page.getByRole("checkbox")).toBeDisabled();
  await expect
    .element(page.getByRole("link", { name: "Unsafe" }))
    .not.toHaveAttribute("href", /^javascript:/i);
  await expect
    .element(page.getByRole("button", { name: "Injected control" }))
    .not.toBeInTheDocument();
  await expect.element(page.getByRole("img")).not.toBeInTheDocument();
});
