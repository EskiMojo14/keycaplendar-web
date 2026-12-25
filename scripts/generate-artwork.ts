import * as nodeUrl from "node:url";

import sharp from "sharp";

const resolve = (path: string) => nodeUrl.fileURLToPath(new URL(`../${path}`, import.meta.url));

/** Artwork that is large as an SVG because it embeds images, with the size it is displayed at. */
const artwork = [
  {
    source: "public/logo.svg",
    output: "src/shared/components/wordmark/logo.webp",
    width: 40,
    height: 45,
    quality: 90,
  },
  {
    source: "public/empty.svg",
    output: "src/shared/assets/empty.webp",
    width: 176,
    height: 176,
    quality: 85,
  },
];

// Three pixels per CSS pixel, for dense screens.
const scale = 3;

for (const { source, output, width, height, quality } of artwork) {
  // Render the SVG larger than the output, so scaling down keeps its edges smooth.
  const { size } = await sharp(resolve(source), { density: 300 })
    .resize(width * scale, height * scale, { fit: "contain", background: "transparent" })
    .webp({ quality, effort: 6 })
    .toFile(resolve(output));
  console.log(`Wrote ${output} (${size} bytes)`);
}
