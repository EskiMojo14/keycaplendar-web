import * as zlib from "node:zlib";

import sharp from "sharp";
import { expect, test } from "vite-plus/test";

import {
  encodeSalesImage,
  encodeThumbnail,
  extractThumbnailSeed,
  KeysetImageValidationError,
  normaliseSquareThumbnail,
  normaliseThumbnail,
  readKeysetImage,
  ThumbnailTooSmallError,
} from "./-images.server";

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

test("rejects a file with a valid signature but invalid image data", async () => {
  const file = new File(
    [new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])],
    "image.png",
  );
  await expect(readKeysetImage(file, AbortSignal.timeout(1000))).rejects.toBeInstanceOf(
    KeysetImageValidationError,
  );
});

test("accepts AVIF declared by a compatible brand", async () => {
  const image = await sharp({
    create: { width: 2, height: 2, channels: 3, background: "#4285f4" },
  })
    .avif()
    .toBuffer();
  image.write("mif1", 8, "ascii");
  const file = new File([image], "image.avif");
  await expect(readKeysetImage(file, AbortSignal.timeout(1000))).resolves.toMatchObject({
    type: "image/avif",
    extension: "avif",
  });
});

test("centre-crops and resizes a thumbnail before extracting its seed", async () => {
  const centre = await sharp({
    create: { width: 960, height: 540, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();
  const source = await sharp({
    create: { width: 960, height: 960, channels: 3, background: "#ff0000" },
  })
    .composite([{ input: centre, left: 0, top: 210 }])
    .png()
    .toBuffer();
  const thumbnail = await normaliseThumbnail(source);
  const metadata = await sharp(thumbnail).metadata();
  expect(metadata.width).toBe(480);
  expect(metadata.height).toBe(270);
  await expect(extractThumbnailSeed(thumbnail)).resolves.toBe("#4285f4");
});

test("crops a square thumbnail from the whole image, not its 16:9 crop", async () => {
  const centre = await sharp({
    create: { width: 960, height: 540, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();
  const source = await sharp({
    create: { width: 1200, height: 960, channels: 3, background: "#ff0000" },
  })
    .composite([{ input: centre, left: 120, top: 210 }])
    .png()
    .toBuffer();
  const { data, info } = await sharp(await normaliseSquareThumbnail(source))
    .raw()
    .toBuffer({ resolveWithObject: true });
  expect([info.width, info.height]).toEqual([320, 320]);
  const pixel = (y: number) => [...data.subarray((y * 320 + 160) * info.channels).subarray(0, 3)];
  expect(pixel(10)).toEqual([255, 0, 0]);
  expect(pixel(160)).toEqual([66, 133, 244]);
});

test("does not upscale the square thumbnail of the smallest image accepted", async () => {
  const source = await sharp({
    create: { width: 480, height: 270, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();
  const { width, height } = await sharp(await normaliseSquareThumbnail(source)).metadata();
  expect([width, height]).toEqual([270, 270]);
});

test("rejects a thumbnail that would require upscaling", async () => {
  const source = await sharp({
    create: { width: 479, height: 270, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();
  await expect(normaliseThumbnail(source)).rejects.toBeInstanceOf(ThumbnailTooSmallError);
});

test("keeps animated thumbnail frames when resizing and encoding", async () => {
  const pixels = Buffer.alloc(480 * 540 * 3);
  pixels.fill(255, 480 * 270 * 3);
  const source = await sharp(pixels, {
    raw: { width: 480, height: 540, channels: 3, pageHeight: 270 },
  })
    .gif({ delay: [100, 100] })
    .toBuffer();
  const thumbnail = await encodeThumbnail(await normaliseThumbnail(source));
  const metadata = await sharp(thumbnail.bytes, { animated: true }).metadata();
  expect(metadata.format).toBe("webp");
  expect(metadata.pages).toBe(2);
  expect(metadata.width).toBe(480);
  expect(metadata.pageHeight).toBe(270);
});

test("stores a flat sales graph as lossless WebP at its original size", async () => {
  const bar = await sharp({
    create: { width: 300, height: 40, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();
  const source = await sharp({
    create: { width: 1449, height: 600, channels: 3, background: "#ffffff" },
  })
    .composite([{ input: bar, left: 100, top: 100 }])
    .png()
    .toBuffer();
  const image = await readKeysetImage(new File([source], "graph.png"), AbortSignal.timeout(1000));
  const stored = await encodeSalesImage(image);
  expect(stored).toMatchObject({ type: "image/webp", extension: "webp" });
  expect(stored.bytes.length).toBeLessThan(source.length);
  const pixels = await sharp(stored.bytes).ensureAlpha().raw().toBuffer();
  expect(pixels.equals(await sharp(source).ensureAlpha().raw().toBuffer())).toBe(true);
});

test("keeps a sales image that is already smaller than its WebP encodings", async () => {
  const source = await sharp("test/common/fixtures/kat-lich.png").jpeg({ quality: 10 }).toBuffer();
  const image = await readKeysetImage(new File([source], "graph.jpg"), AbortSignal.timeout(1000));
  await expect(encodeSalesImage(image)).resolves.toBe(image);
});

test("keeps a sales image too tall for WebP", async () => {
  const source = await sharp({
    create: { width: 10, height: 16_384, channels: 3, background: "#4285f4" },
  })
    .png()
    .toBuffer();
  const image = await readKeysetImage(new File([source], "graph.png"), AbortSignal.timeout(1000));
  await expect(encodeSalesImage(image)).resolves.toBe(image);
});

test("keeps a sales image too large to encode while saving", async () => {
  const source = await sharp({
    create: { width: 4001, height: 3000, channels: 3, background: "#4285f4" },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  await expect(
    encodeSalesImage({ bytes: source, type: "image/png", extension: "png" }),
  ).resolves.toMatchObject({ type: "image/png" });
});

test("keeps an animated PNG sales image", async () => {
  const still = await sharp({
    create: { width: 600, height: 300, channels: 3, background: "#4285f4" },
  })
    .png({ compressionLevel: 0 })
    .toBuffer();
  const animationControl = Buffer.alloc(20);
  animationControl.writeUInt32BE(8, 0);
  animationControl.write("acTL", 4, "ascii");
  animationControl.writeUInt32BE(1, 8);
  animationControl.writeUInt32BE(zlib.crc32(animationControl.subarray(4, 16)), 16);
  // The signature and header chunk take up the first 33 bytes.
  const source = Buffer.concat([still.subarray(0, 33), animationControl, still.subarray(33)]);
  const image = await readKeysetImage(new File([source], "graph.png"), AbortSignal.timeout(1000));
  await expect(encodeSalesImage(image)).resolves.toBe(image);
});

test("does not create a seed from a fully transparent thumbnail", async () => {
  const image = await sharp({
    create: { width: 2, height: 2, channels: 4, background: "#4285f400" },
  })
    .png()
    .toBuffer();

  await expect(extractThumbnailSeed(image)).resolves.toBeNull();
});
