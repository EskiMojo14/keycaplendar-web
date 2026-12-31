import * as crypto from "node:crypto";
import * as dns from "node:dns/promises";
import * as events from "node:events";
import * as http from "node:http";
import * as https from "node:https";
import * as net from "node:net";

import { imageToSeedColors } from "#/shared/lib/palette/image-palette";
import { assert } from "#/utils";

const imageLimit = 8 * 1024 * 1024;
export class KeysetImageValidationError extends Error {}

/**
 * Loads sharp's native image library when an image is processed. The route tree reaches this
 * module from every server render, so a static import would load it on every cold start.
 */
async function loadSharp() {
  const { default: sharp } = await import("sharp");
  return sharp;
}

const allowedIpv6 = new net.BlockList();
allowedIpv6.addSubnet("2000::", 3, "ipv6");
const nonPublicIps = new net.BlockList();
for (const [address, prefix] of [
  ["0.0.0.0", 8],
  ["10.0.0.0", 8],
  ["100.64.0.0", 10],
  ["127.0.0.0", 8],
  ["169.254.0.0", 16],
  ["172.16.0.0", 12],
  ["192.0.0.0", 24],
  ["192.0.2.0", 24],
  ["192.88.99.0", 24],
  ["192.168.0.0", 16],
  ["198.18.0.0", 15],
  ["198.51.100.0", 24],
  ["203.0.113.0", 24],
  ["224.0.0.0", 3],
] as const) {
  nonPublicIps.addSubnet(address, prefix);
}
for (const [address, prefix] of [
  ["2001::", 23],
  ["2001:db8::", 32],
  ["2002::", 16],
  ["3fff::", 20],
] as const) {
  nonPublicIps.addSubnet(address, prefix, "ipv6");
}

function isPublicAddress(address: string) {
  const family = net.isIP(address);
  if (family === 4) return !nonPublicIps.check(address);
  return family === 6 && allowedIpv6.check(address, "ipv6") && !nonPublicIps.check(address, "ipv6");
}

async function downloadImage(source: string, signal: AbortSignal) {
  let url = new URL(source);
  for (let redirects = 0; redirects <= 4; redirects++) {
    if (
      (url.protocol !== "https:" && url.protocol !== "http:") ||
      url.username ||
      url.password ||
      url.port
    ) {
      throw new Error("Image URL must use public HTTP(S) without credentials or a custom port.");
    }

    const hostname = url.hostname.replace(/^\[|\]$/g, "");
    signal.throwIfAborted();
    const addresses = await dns.lookup(hostname, { all: true });
    const destination = addresses.find(({ family }) => family === 4) ?? addresses[0];
    if (!destination || addresses.some(({ address }) => !isPublicAddress(address))) {
      throw new Error("Image URL resolves to a non-public address.");
    }

    const get = url.protocol === "https:" ? https.get : http.get;
    const request = get(url, {
      agent: false,
      signal,
      family: destination.family,
      // Use the address we validated, not a second DNS lookup at connection time.
      lookup: (_hostname, _options, callback) =>
        callback(null, destination.address, destination.family),
    });
    const [response] = await events.once(request, "response");
    assert(response instanceof http.IncomingMessage);

    const status = response.statusCode ?? 0;
    if ([301, 302, 303, 307, 308].includes(status) && response.headers.location) {
      response.destroy();
      url = new URL(response.headers.location, url);
      continue;
    }
    if (Number(response.headers["content-length"]) > imageLimit) {
      response.destroy();
      throw new KeysetImageValidationError("Image exceeds the size limit.");
    }
    if (status !== 200) {
      response.destroy();
      throw new Error(`Image response was unsuccessful (HTTP ${status}).`);
    }

    let size = 0;
    const chunks: Array<Buffer> = [];
    for await (const chunk of response) {
      if (!Buffer.isBuffer(chunk)) throw new Error("Expected binary image data.");
      size += chunk.length;
      if (size > imageLimit) throw new KeysetImageValidationError("Image exceeds the size limit.");
      chunks.push(chunk);
    }
    return Buffer.concat(chunks, size);
  }
  throw new Error("Image URL redirected too many times.");
}

function imageFormat(bytes: Buffer) {
  if (bytes.subarray(0, 8).toString("hex") === "89504e470d0a1a0a") {
    return { type: "image/png", extension: "png" };
  }
  if (bytes.subarray(0, 3).toString("hex") === "ffd8ff") {
    return { type: "image/jpeg", extension: "jpg" };
  }
  const header = bytes.toString("ascii", 0, 12);
  if (header.startsWith("GIF87a") || header.startsWith("GIF89a")) {
    return { type: "image/gif", extension: "gif" };
  }
  if (header.startsWith("RIFF") && header.endsWith("WEBP")) {
    return { type: "image/webp", extension: "webp" };
  }
  if (bytes.length >= 16 && header.slice(4, 8) === "ftyp") {
    const declaredSize = bytes.readUInt32BE(0);
    const extended = declaredSize === 1;
    const headerSize = extended ? 16 : 8;
    if (bytes.length >= headerSize + 8) {
      const boxSize = extended ? bytes.readBigUInt64BE(8) : BigInt(declaredSize || bytes.length);
      if (boxSize >= BigInt(headerSize + 8) && boxSize <= BigInt(bytes.length)) {
        const majorBrand = bytes.toString("ascii", headerSize, headerSize + 4);
        if (majorBrand === "avif" || majorBrand === "avis") {
          return { type: "image/avif", extension: "avif" };
        }
        for (let offset = headerSize + 8; offset + 4 <= Number(boxSize); offset += 4) {
          const brand = bytes.toString("ascii", offset, offset + 4);
          if (brand === "avif" || brand === "avis") {
            return { type: "image/avif", extension: "avif" };
          }
        }
      }
    }
  }
  throw new KeysetImageValidationError("Unsupported image format.");
}

export async function readKeysetImage(source: File | string, signal: AbortSignal) {
  if (source instanceof File && source.size > imageLimit) {
    throw new KeysetImageValidationError("Image exceeds the size limit.");
  }
  const bytes =
    typeof source === "string"
      ? await downloadImage(source, signal)
      : Buffer.from(await source.arrayBuffer());
  const format = imageFormat(bytes);
  const sharp = await loadSharp();
  try {
    await sharp(bytes, { limitInputPixels: 40_000_000 }).resize(1, 1).raw().toBuffer();
  } catch (error) {
    throw new KeysetImageValidationError("Image could not be decoded.", { cause: error });
  }
  return { bytes, ...format };
}

type KeysetImage = Awaited<ReturnType<typeof readKeysetImage>>;

export class ThumbnailTooSmallError extends Error {
  constructor() {
    super("Thumbnail must be at least 480 by 270 pixels.");
  }
}

export async function fingerprintImage(source: File | string | null) {
  if (source === null) return null;
  if (typeof source === "string") return { url: source };
  if (source.size > imageLimit) throw new Error("Image exceeds the size limit.");
  const bytes = Buffer.from(await source.arrayBuffer());
  return { sha256: crypto.createHash("sha256").update(bytes).digest("hex") };
}

export function fingerprintCreateRequest(value: unknown) {
  return crypto.createHash("sha256").update(JSON.stringify(value)).digest("hex");
}

/**
 * Crops an image to the thumbnail size. The result is lossless, so seed colours are read from the
 * cropped pixels and `encodeThumbnail` is the only step that loses quality.
 */
export async function normaliseThumbnail(bytes: Buffer) {
  const sharp = await loadSharp();
  const { data, info } = await sharp(bytes, { limitInputPixels: 40_000_000, animated: true })
    .rotate()
    .resize(480, 270, { fit: "cover", position: "centre", withoutEnlargement: true })
    .webp({ lossless: true, effort: 0 })
    .toBuffer({ resolveWithObject: true });
  if (info.width !== 480 || (info.pageHeight ?? info.height) !== 270) {
    throw new ThumbnailTooSmallError();
  }
  return data;
}

/** The width and height of a square thumbnail, unless the image it is cropped from is smaller. */
const squareThumbnailSize = 320;

/** Centre-crops an image to a square, keeping any animation. The result is lossless. */
export async function normaliseSquareThumbnail(bytes: Buffer) {
  const sharp = await loadSharp();
  const options = { limitInputPixels: 40_000_000 };
  const { autoOrient } = await sharp(bytes, options).metadata();
  const size = Math.min(squareThumbnailSize, autoOrient.width, autoOrient.height);
  return sharp(bytes, { ...options, animated: true })
    .rotate()
    .resize(size, size, { fit: "cover", position: "centre" })
    .webp({ lossless: true, effort: 0 })
    .toBuffer();
}

export const thumbnailExtension = "webp";

/** Encodes a thumbnail for storage at its current size, keeping any animation. */
export async function encodeThumbnail(bytes: Buffer) {
  const sharp = await loadSharp();
  const encoded = await sharp(bytes, { limitInputPixels: 40_000_000, animated: true })
    .rotate()
    .webp({ quality: 80, smartSubsample: true, effort: 6 })
    .toBuffer();
  return { bytes: encoded, type: "image/webp", extension: thumbnailExtension };
}

/** The largest width or height WebP can store. */
const webpDimensionLimit = 16_383;

/**
 * The most pixels, across all frames, to encode as a sales image. Encoding runs inside the save
 * request, where a larger image could exhaust the server function's time or memory.
 */
const salesImagePixelLimit = 12_000_000;

/** The most pixels to also try as lossless WebP, which costs more than lossy for noisy images. */
const losslessPixelLimit = 4_000_000;

/** Whether a PNG is animated: its `acTL` chunk must come before the image data. */
function isAnimatedPng(bytes: Buffer) {
  // Each chunk is a four-byte length, a four-byte type, the data and a four-byte checksum.
  for (let offset = 8; offset + 8 <= bytes.length; offset += bytes.readUInt32BE(offset) + 12) {
    const type = bytes.toString("ascii", offset + 4, offset + 8);
    if (type === "acTL") return true;
    if (type === "IDAT") return false;
  }
  return false;
}

/**
 * Encodes a sales image for storage at its original resolution, keeping any animation. Flat graphs
 * are smallest as lossless WebP and photographic ones as lossy, so this keeps the smaller of the
 * two, trying only lossy for a large image. The original is kept when it is already smaller, too
 * large to encode, or an animated PNG, of which sharp reads only the first frame.
 */
export async function encodeSalesImage(image: KeysetImage) {
  if (image.type === "image/png" && isAnimatedPng(image.bytes)) return image;
  const sharp = await loadSharp();
  const options = { limitInputPixels: 40_000_000 };
  const { width, height, pages = 1 } = await sharp(image.bytes, options).metadata();
  const pixels = width * height * pages;
  if (Math.max(width, height) > webpDimensionLimit || pixels > salesImagePixelLimit) return image;

  const source = sharp(image.bytes, { ...options, animated: true }).rotate();
  // Encode one at a time to limit peak memory.
  let bytes = await source
    .clone()
    .webp({ quality: 90, smartSubsample: true, effort: 4 })
    .toBuffer();
  if (pixels <= losslessPixelLimit) {
    const lossless = await source.clone().webp({ lossless: true, effort: 4 }).toBuffer();
    if (lossless.length <= bytes.length) bytes = lossless;
  }
  if (image.bytes.length <= bytes.length) return image;
  return { bytes, type: "image/webp", extension: "webp" };
}

export async function extractThumbnailSeed(bytes: Buffer) {
  return (await extractThumbnailSeeds(bytes))[0] ?? null;
}

export async function extractThumbnailSeeds(bytes: Buffer) {
  const sharp = await loadSharp();
  const { data, info } = await sharp(bytes, { limitInputPixels: 40_000_000 })
    .resize(128, 128, { fit: "inside", withoutEnlargement: true })
    .toColourspace("srgb")
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  if (!data.some((channel, index) => index % 4 === 3 && channel === 255)) return [];
  return imageToSeedColors({ width: info.width, height: info.height, data });
}
