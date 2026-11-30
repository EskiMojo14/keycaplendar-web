# Image palettes

Use `imageToMaterialPalette` from `src/shared/lib/image-palette.ts` to generate
Material system colors from decoded image pixels. The same synchronous function
runs in the browser and on the server; it doesn't load images, fetch URLs, or
depend on canvas, `document`, or Node APIs.

```tsx
import { imageToMaterialPalette } from "#/shared/lib/image-palette";

const pixels = {
  width: 1,
  height: 1,
  data: new Uint8Array([255, 0, 0, 255]),
};
const styles = imageToMaterialPalette(pixels);

// styles["--md-sys-color-primary"] === "light-dark(#904b40, #ffb4a8)"
const preview = <section style={styles}>Image-themed content</section>;
```

In the browser, pass the `ImageData` returned by `context.getImageData(...)`
directly. On the server, decode the image using your chosen decoder and provide
`width`, `height`, and its RGBA `Uint8Array` or `Uint8ClampedArray` (including Node
Buffers). Bytes must be interleaved red, green, blue, alpha in the sRGB color space,
with exactly four bytes per pixel. Subarray offsets are preserved and the input
isn't mutated. Convert wide-gamut or floating-point pixels to 8-bit sRGB first.

Material Color Utilities quantizes and scores the opaque pixels, then builds a
standard-contrast Tonal Spot scheme. Pixels with alpha below 255 are ignored,
matching its image extraction API. Invalid dimensions, mismatched data lengths,
explicit non-sRGB input, and images without any fully opaque pixels throw
`RangeError`. For valid images whose colors don't qualify for a theme (such as
grayscale), the library uses its documented Google Blue seed.

The result is a plain, serializable object of `--md-sys-color-*` properties,
including every system role in the existing palette and the library's additional
dim roles. Each colour value is `light-dark(#rrggbb, #rrggbb)`, so it follows
the inherited `color-scheme`, including the project's theme preference. Each role also has
`-is-light-in-light` and `-is-light-in-dark` flags (`"0"` or `"1"`) for the
[foreground grade](foreground-grade.md), plus a `-is-light` alias that resolves
against the active scheme. It doesn't change the global theme or extended color
tokens. Apply it to a container to theme that subtree; outside the app, ensure
an ancestor has `color-scheme: light dark`.

To generate all three contrast levels from the same image for caching or later
selection, use `imageToMaterialPalettes`:

```tsx
import { imageToMaterialPalettes } from "#/shared/lib/image-palette";

const palettes = imageToMaterialPalettes(pixels);
const preview = <section style={palettes.high}>High-contrast content</section>;
```

The result has `standard`, `medium`, and `high` style objects, using Material
contrast levels 0, 0.5, and 1 respectively. The standard result is identical
to `imageToMaterialPalette`. Applying a palette does not automatically follow
the global contrast preference: the caller must select and update the
appropriate object, including resolving system contrast.

Extraction is synchronous. Prefer a thumbnail for large images, and avoid
recomputing the palette on every render. If you decode separately in each runtime,
differences in decoder output can produce different palettes; generate once and
serialize the result when exact SSR/client agreement is needed.

The dependency is pinned to 0.4.0 with an ESM import patch; see the
[patch ledger](../patches/README.md).

## Storybook demo

Open **Foundations / Image Palette / Uploadable Image** to upload a local image
and preview its palette on a card and buttons. Extraction uses a thumbnail with
a longest edge of 128px; the card displays the original image. The image stays
in the browser, and object URLs are released when replaced, reset, or unmounted.
Invalid or fully transparent images produce an accessible error message.

Use the variant control to compare filled, elevated, and outlined cards, and the
theme and contrast toolbars to compare palettes. System contrast follows
`prefers-contrast: more`, matching the global theme. The generated palette is
scoped to the card. **Reset image** restores the default card; the favorite
button demonstrates a local toggle without saving anything.
