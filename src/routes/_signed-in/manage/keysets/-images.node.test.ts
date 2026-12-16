import sharp from "sharp";
import { expect, test } from "vite-plus/test";

import { extractThumbnailSeed, readKeysetImage } from "./-images.server";

test.each(["http://127.0.0.1/image.png", "http://[::1]/image.png"])(
  "refuses to download a catalogue image from %s",
  async (source) => {
    const signal = AbortSignal.timeout(1000);
    await expect(readKeysetImage(source, signal)).rejects.toThrow("non-public address");
  },
);

test("does not trust the uploaded file's declared media type", async () => {
  const file = new File(["Not a PNG"], "image.png", { type: "image/png" });
  const signal = AbortSignal.timeout(1000);
  await expect(readKeysetImage(file, signal)).rejects.toThrow("Unsupported image format");
});

test("extracts the seed from opaque thumbnail pixels", async () => {
  const image = await sharp({
    create: { width: 256, height: 128, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();

  await expect(extractThumbnailSeed(image)).resolves.toBe("#4285f4");
});

test("does not create a seed from a fully transparent thumbnail", async () => {
  const image = await sharp({
    create: { width: 2, height: 2, channels: 4, background: "#4285f400" },
  })
    .png()
    .toBuffer();

  await expect(extractThumbnailSeed(image)).resolves.toBeNull();
});
