import { expect, test, vi } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { createRouteContextWrapper } from "#test/browser/route-context";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich } from "#test/common/fixtures/keysets";

import { KeysetCard } from ".";

test("a card does not show a palette button", async () => {
  using decode = vi.spyOn(HTMLImageElement.prototype, "decode");
  const { Wrapper } = await createRouteContextWrapper();
  await page.renderWithProviders(
    <KeysetCard keyset={{ ...katLich, thumbnail: katLichThumbnail }} />,
    { wrapper: Wrapper },
  );
  const image = page.getByRole("img", { name: "KAT Lich keycaps" });
  await expect.element(image).toBeVisible();
  await expect
    .element(page.getByRole("button", { name: "Apply seed colour" }))
    .not.toBeInTheDocument();
  await expect
    .poll(() => {
      const element = image.element();
      return element instanceof HTMLImageElement && element.complete && element.naturalWidth > 0;
    })
    .toBe(true);
  await new Promise(requestAnimationFrame);
  await new Promise(requestAnimationFrame);
  expect(decode).not.toHaveBeenCalled();
});
