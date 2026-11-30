import { expect, test } from "vite-plus/test";
import { page } from "vite-plus/test/browser";

import { imageToMaterialPalette } from "./image-palette";

test("accepts real canvas ImageData and can be passed directly to a React style prop", async () => {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) throw new Error("Canvas 2D context is unavailable");
  context.fillStyle = "#ff0000";
  context.fillRect(0, 0, 1, 1);
  const image = context.getImageData(0, 0, 1, 1);
  const styles = imageToMaterialPalette(image) ?? undefined;
  const expected = imageToMaterialPalette({
    width: 1,
    height: 1,
    data: new Uint8Array([255, 0, 0, 255]),
  });
  expect(styles).toEqual(expected);
  expect(styles?.["--md-sys-color-primary"]).toBe("light-dark(#904b40, #ffb4a8)");
  await page.render(
    <section style={styles} aria-label="Image theme">
      Image palette ready
    </section>,
  );
  await expect
    .element(page.getByRole("region", { name: "Image theme" }))
    .toHaveTextContent("Image palette ready");
});
