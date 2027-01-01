# Image palettes

For rendered content, prefer the cacheable [palette stylesheet](#palette-stylesheets)
and [extended-colour stylesheet](#extended-colours) endpoints over calling
palette generators in consumers. They avoid repeated generation and follow
theme and contrast preferences without additional JavaScript.

Extract a seed colour from decoded image pixels with `imageToSeedColor`.
Use `seedToMaterialPalette` directly when a stylesheet cannot meet the need,
such as when JavaScript needs the generated values. Both functions run
synchronously in the browser and on the server; neither loads images, fetches
URLs, or depends on canvas, `document`, or Node APIs.

```tsx
import { imageToSeedColor, seedToMaterialPalette } from "#/shared/lib/palette/image-palette";

const pixels = {
  width: 1,
  height: 1,
  data: new Uint8Array([255, 0, 0, 255]),
};
const seedColor = imageToSeedColor(pixels); // "#ff0000"
const styles = seedColor === null ? undefined : seedToMaterialPalette(seedColor);

// styles?.["--md-sys-color-primary"] === "light-dark(#914b41, #ffb4a8)"
const preview = <section style={styles}>Image-themed content</section>;
```

In the browser, pass the `ImageData` returned by `context.getImageData(...)`
directly. On the server, decode the image using your chosen decoder and provide
`width`, `height`, and its RGBA `Uint8Array` or `Uint8ClampedArray` (including Node
Buffers). Bytes must be interleaved red, green, blue, alpha in the sRGB color space,
with exactly four bytes per pixel. Subarray offsets are preserved and the input
isn't mutated. Convert wide-gamut or floating-point pixels to 8-bit sRGB first.

Extraction uses Material Color Utilities to quantize and score fully opaque
pixels and returns a lowercase sRGB `#rrggbb` string. Invalid dimensions,
mismatched data lengths, explicit non-sRGB input, and images without any fully
opaque pixels throw `RangeError`. If no colors qualify for a theme (as with a
grayscale image), extraction returns `null`. Leave palette styles unset so the
app's default theme applies.
Palette generation takes a seed in the same format (others throw `RangeError`)
and builds a scheme without quantizing or scoring again.
An optional tertiary seed in the same format supplies the tertiary tonal
palette without changing the primary seed, and `preservePrimaryChroma` keeps the
primary seed's own chroma:

```ts
import { seedToMaterialPalette, seedToMaterialPalettes } from "#/shared/lib/palette/image-palette";

const accented = seedToMaterialPalette("#514064", "standard", {
  tertiarySeed: "#eec06e",
  preservePrimaryChroma: true,
});
const accentedContrasts = seedToMaterialPalettes("#514064", { tertiarySeed: "#eec06e" });
```

### Chroma of assigned and suggested colours

Palettes use the library's 2025 colour rules (`specVersion: "2025"`), and Material's
Tonal Spot variant unless they have another [colour style](#colour-styles). How much
of a seed's chroma a tonal palette keeps depends on what the seed represents:

| Seeds                                                                       | Primary chroma | Tertiary without an accent                    |
| --------------------------------------------------------------------------- | -------------- | --------------------------------------------- |
| The default theme, custom seed colours, avatars, and keyset thumbnails      | Always 36      | The primary's hue turned by 60°, at chroma 36 |
| Keysets with an assigned primary, and preferences saved from their palettes | The seed's own | The primary's hue, at half the seed's chroma  |

Thumbnail and custom seeds only suggest a hue, so they take a fixed chroma. Their
tertiary is stronger than Tonal Spot's standard 24, to match the default theme's.
The default theme's own tertiary seed also takes a chroma of 36
(`preserveTertiaryChroma: false`).

Colours someone assigned to a keyset represent it, so `preservePrimaryChroma`
keeps their strength. It also stops the secondary and neutral colours from being more
colourful than the seed, so a grey keyset stays grey. One without an accent doesn't
gain a hue that nobody chose.

The other roles vary with theme and contrast and are not exact colour matches.

### Colour styles

A palette's `style` is one of the `paletteStyles` in
`src/shared/lib/palette/palette-link.ts`, which are the variants that the 2025
rules cover:

| Style        | Material variant | Character                                                  |
| ------------ | ---------------- | ---------------------------------------------------------- |
| `tonal`      | Tonal Spot       | The default: moderate colours, with the rules above        |
| `neutral`    | Neutral          | Almost grey                                                |
| `vibrant`    | Vibrant          | Very strong colours and tinted surfaces, with similar hues |
| `expressive` | Expressive       | Strong colours and tinted surfaces, with contrasting hues  |

Outside `tonal`, seeds only supply hues:

- The style sets the chroma of both the primary and a chosen accent, even for
  colours assigned to a keyset.
- Without an accent, the style chooses the tertiary hue. The default theme passes its
  own orange (`defaultAccentColor`) as the accent, so every style keeps it.
- Assigned greys stay grey, whether they're the primary or the accent, because the
  hue of a grey is meaningless. `isNeutralColor` decides what counts as grey.

Users choose a style in [Preferences](state-management.md#preference-injection), and it
applies to every palette on the site. In components, `useKeysetPalette` returns a
keyset's palette in the current style, and `useColorStyle` returns the style for other
palettes. Loaders return seeds from `keysetSeedPalettes` without a style, and route
heads add the saved one with `savedColorStyle(matches)`. `sitePalette` returns the
document's own palette, or `undefined` when the shipped theme supplies it.

Decorative [harmonised colours](#harmonised-extended-colours) follow the style too.
The others are the same in every style, because Neutral would make the
[status colours](keyset-status-colours.md) nearly identical, and charts rely on them
to tell statuses apart.

The palette is a plain, serializable object of `--md-sys-color-*` properties,
including every system role except the [omitted ones](#omitted-roles). Each colour value is
`light-dark(#rrggbb, #rrggbb)`, so it follows
the inherited `color-scheme`, including the project's theme preference. Each role also has
`-is-light-in-light` and `-is-light-in-dark` flags (`"0"` or `"1"`) for the
[foreground grade](foreground-grade.md), plus a `-is-light` alias that resolves
against the active scheme. It doesn't change the global theme or extended color
tokens. Apply it to a container to theme that subtree; outside the app, ensure
an ancestor has `color-scheme: light dark`.

### Dim roles

The 2025 rules add `primary-dim`, `secondary-dim`, `tertiary-dim` and `error-dim`.
They come from [Wear OS](https://developer.android.com/design/ui/wear/guides/styles/color/roles-tokens),
where the accent ones are less prominent alternatives to their base role:

| Role            | Wear OS guidance                                                            | Wear Compose examples                                     |
| --------------- | --------------------------------------------------------------------------- | --------------------------------------------------------- |
| `primary-dim`   | Supporting items beside a `primary` main action                             | Date and time picker confirm buttons, variant slider bars |
| `secondary-dim` | Passive elements in dense areas                                             | Unselected time picker text, the volume level bar         |
| `tertiary-dim`  | Actions related to a tertiary one that don't need immediate focus           | None                                                      |
| `error-dim`     | Serious errors and emergency actions; `error` is the less urgent of the two | The failure confirmation's icon                           |

Compose Material 3 for phones has none of these roles, and no component here uses
them. Prefer a base or `-container` role, which Material's phone components use.

If you do use one, check its contrast in the dark theme. The library matches `on-*`
colours to the dim roles only for watches. Here they are matched to the base roles,
so text on a dim fill can fall below 4.5:1 in the dark theme at standard contrast:
`on-error` on `error-dim` is about 3.5:1. Dim text on surface containers can fall
below it there too.

These roles are separate from `surface-dim`, a dimmer variant of `surface`, and from
the `-fixed-dim` roles, which are stronger versions of `-fixed` that stay the same
in both themes.

### Omitted roles

Palettes leave out four of Material's older roles, which the 2025 rules make identical
to others. When Compose uses one, use its equivalent:

| Omitted role      | Use instead                 |
| ----------------- | --------------------------- |
| `background`      | `surface`                   |
| `on-background`   | `on-surface`                |
| `surface-variant` | `surface-container-highest` |
| `surface-tint`    | `primary`                   |

## Store the seed on the keyset

Extract a new seed when the thumbnail changes. Save it alongside the thumbnail
as `keysets.seed_color`, including `null` to clear a previous seed when the new
image has no suitable colors. When [creating a keyset](data-authorization.md#supabase-sdk),
pass a qualifying seed as `p_seed_color` or omit the argument for `null`. The seed
is also available on `keysets_with_status`. Store only the seed, not the derived
style objects; this avoids decoding the image again or storing palettes for
multiple contrast levels.

The catalogue form centre-crops new thumbnails to 16:9 and resizes them to
480 × 270 on the server, whether they came from a file or an external URL.
New thumbnails must be large enough to avoid upscaling. An undersized image shows
the minimum dimensions instead of offering a colour-extraction retry. The form
previews the crop; supplemental and sales images retain their original resolution.
Unchanged existing thumbnails remain unchanged.

New thumbnails are stored as WebP. Sales images are too, using whichever of
lossless and quality 90 encoding is smaller. Lossless is only tried up to
4 megapixels, to limit the time and memory a save needs. A sales image is stored
as uploaded if it is already smaller, over 12 megapixels across all its frames,
over 16,383 pixels on a side, or an animated PNG. Supplemental images are
stored as uploaded. Every stored keyset image is cached for a
year, through `keysetImageCacheControl` in
`src/routes/_signed-in/manage/keysets/-image-paths.ts`. Pass it to every upload
to the bucket, and never replace the bytes at an existing path: give a changed
or re-encoded image a new name.

The form offers up to four suitable seed colours from a sample at most 128 pixels
on each side and defaults to the first. For an unchanged thumbnail, its saved
seed remains available while comparing candidates, even when it is not among
them. A replacement image gets its own candidates. When no colour is suitable,
the seed is `null` unless the unchanged thumbnail already has a saved seed.
The chosen seed is saved in the same transaction as the thumbnail URL. The
extractor decodes thumbnails up to 40 megapixels and samples the first frame of
animated images. A selected primary palette colour still takes precedence.

Keyset reads include their assigned colours, roles and hex values in the same
request, including paginated catalogue results. Use the assigned primary's
hex when present, otherwise the thumbnail seed. Use the assigned accent's
hex as the tertiary seed when present. An assigned primary
[keeps its own chroma](#chroma-of-assigned-and-suggested-colours), but a thumbnail seed doesn't. If neither primary nor thumbnail seed
is available, use the default theme even when an accent is assigned. When the
keyset has no assigned primary or accent and its thumbnail seed is
near-neutral (OKLCH chroma below 0.02, about HCT chroma 6), also use the
default theme. A grey, white or black seed has no meaningful hue, so its
palette would take an unrelated tint. Assigned colours always apply, however
neutral they are. Shared
colour edits invalidate keyset queries; the stylesheet URL changes with the
resolved hex values. Shared colour edits do not update `keysets.updated_at`.

`seedToMaterialPalette` generates only the requested contrast: `standard`
(the default), `medium`, or `high`. These use Material contrast levels 0, 0.5,
and 1, respectively. If the caller needs all three at once,
`seedToMaterialPalettes(seedColor)` returns an object keyed by contrast.
Applying a palette does not automatically follow the global contrast
preference; the caller must resolve system contrast and select the palette.

The convenience functions `imageToMaterialPalette(pixels)` and
`imageToMaterialPalettes(pixels)` still handle both steps, returning the
standard palette and all three contrast palettes respectively, or `null` if
no colors qualify.

### Square thumbnails

Every keyset also has a `square_thumbnail`, for layouts that show it at 1:1.
Saving a new thumbnail centre-crops the same image to a square of up to
320 × 320, before its 16:9 crop, so the square keeps the top and bottom that the
16:9 thumbnail loses. An unchanged thumbnail keeps its existing square,
unless that is an external image that can no longer be read, or a stored one that
is missing from the bucket, which is replaced with a crop of the thumbnail.
Legacy keysets use the squares the legacy site made, some of which were framed
by hand. Until the [legacy import](legacy-migration.md) copies them, a keyset
added before squares existed uses its 16:9 thumbnail, which the layout crops.
The seed colour always comes from the 16:9 thumbnail.

## Palette stylesheets

To theme content without shipping the generator to the client,
link `/palettes/v4/<style>/<hex>.css`, where `<hex>` is the stored seed without `#`.
Then mark the themed container with a matching `data-palette` attribute:

```tsx
head: (() => ({
  links: [{ rel: "stylesheet", href: `/palettes/v4/tonal/${seedColor.slice(1)}.css` }],
}),
  (<section data-palette={seedColor.slice(1)}>Keyset-themed content</section>));
```

The stylesheet contains all three contrast levels, scoped to
`[data-palette="<hex>"]` and selected with the same `data-contrast` attributes as the
global theme, including `prefers-contrast: more` for the system preference.
The per-seed CSS supplies the colours and per-scheme lightness flags. Load it
alongside the app theme, which declares the matching `-is-light` aliases once
on `[data-palette]`. Inline palette style objects still include their own aliases.
Theme and contrast changes need no refetch or JavaScript. Explicit contrast
attributes on nested elements take precedence over the system preference.
`hexToPaletteStylesheet` in `src/shared/lib/palette/palette-stylesheet.ts` builds the
same CSS for other server-side uses.

Only known styles and lowercase six-digit hex values are served; anything else returns 404, so
each palette has a single cacheable URL. Responses are `immutable` for a year in
browsers and are kept in Netlify's durable CDN cache, shared by every edge, so
functions only generate a stylesheet the first time any visitor requests it.
The extended-colour and harmonised-colour stylesheets use the same caching.
Each response sets a `Netlify-Cache-ID` naming its family and URL version,
such as `palettes-v4`, so deploys do not invalidate the CDN copy.
Increment the version path segment, and its cache ID, whenever the generated output
changes, such as after upgrading Material Color Utilities, adding roles or changing
the lightness flags. Removing roles that nothing uses is an exception, because stale
copies only hold extra declarations. The palette path is `palettesPath` in
`palette-link.ts`, which the route paths must match. Otherwise, browsers and the
CDN will keep serving stale palettes; a deploy alone does not refresh them. To
discard CDN copies without a version change, purge the cache ID as a Netlify
cache tag. Don't link
a stylesheet when the seed is `null`; the default theme applies.

To supply a custom tertiary seed, link
`/palettes/v4/tonal/<primary-hex>/<tertiary-hex>.css` and use both hex values,
separated by a dot, in `data-palette`:

```tsx
<link rel="stylesheet" href="/palettes/v4/tonal/514064/eec06e.css" />
<section data-palette="514064.eec06e">Keyset-themed content</section>
```

Both hex values must be lowercase six-digit sRGB values without `#`. This
stylesheet uses the same theme, contrast and cache behaviour as the single-seed
stylesheet and can coexist with it.

To keep the primary seed's chroma, add a `preserved` segment before it, as in
`/palettes/v4/tonal/preserved/<primary-hex>.css` or
`/palettes/v4/tonal/preserved/<primary-hex>/<tertiary-hex>.css`, and end the
`data-palette` value with `.preserved`. Styles other than `tonal` add their own name
to the end too, as in `514064.eec06e.preserved.vibrant`. `paletteLink` in
`src/shared/lib/palette/palette-link.ts` returns the matching URL and
`data-palette` value for any combination.

Prefer a thumbnail for large images, and avoid recomputing the palette on every
render. Different image decoders can produce different pixels; use the same
extracted seed on the server and client to get the same palette.

Admin user list items derive a local palette from a 128px avatar thumbnail in
the browser. While the image loads, or if it cannot be decoded, read through
CORS, or scored, the item's avatar colour supplies its Material 500 seed
(beige uses its custom seed). If neither provides a seed, the inherited theme
remains in use. Each seed loads the cacheable palette stylesheet described above,
and themes the entire item. Palettes follow the current theme and contrast
preference; changing an avatar cannot apply an older image's result to the item.
Storybook and browser tests intercept palette, extended-colour and harmonised-colour
stylesheet requests with shared MSW handlers in `test/common/msw.ts`, using the same
generators. `enableMsw` registers them as initial handlers before enabling the
network, so resetting story or test handlers preserves stylesheet loading.
The handlers also support
native stylesheet links and static Storybook deployments with the emitted MSW
service worker; no application endpoint or proxy is needed for those previews.
Production continues to serve palettes through the application endpoint.

Keyset cards, list items, detail content, app bar and footer use the resolved
primary and accent and do not extract colours from thumbnails while rendering. Search and detail
routes and My Sets preload the palette stylesheets on the server. My Sets cards
use non-suspending stylesheet links so a newly encountered palette does not
replace the incoming tab with a loading fallback during its view transition.
Card and list-item palette links are non-suspending by default. Standalone
views without route-level preloads can set `suspendPalette` to avoid briefly
showing the inherited palette while their stylesheet loads; use a suitable
Suspense boundary so loading does not replace larger content. `ColourChip`
also defaults to non-suspending; standalone uses can set its `suspendPalette`
prop to wait for the extended-colour stylesheet.
The keyset detail route also preloads each unique extended-colour stylesheet
used by its non-generic assigned colours as soon as loader data is available.
The detail colour chips use non-suspending stylesheet links, so they render
immediately while their stylesheets load. The route-level preloads start the
requests early without replacing the detail page with a loading fallback.
`KeysetDetail` forwards `suspendPalette` to its colour chips; its stories opt in,
while the route leaves it false and relies on the preloads.
If no seed is stored, the content inherits the user's theme. The detail route
loads its palette with a non-hoisted head link so it remains mounted when a
result card's matching link unmounts. If a background refresh changes the
detail's seed before its loader reruns, the route also links the refreshed
palette for the detail content. The detail palette applies to the page shell,
including navigation. The preferences dialog is
portaled outside the shell and retains the user's global palette. The shell
keeps its app bar and footer mounted across navigation and uses the deepest
matched loader's resolved palette for its palette. This is the loader's
snapshot; a background query refresh alone does not update the shell until the
loader runs again. Returning to a cached detail page, such as after saving the
keyset, renders it at once and reruns the loader in the background, so the
detail query must not consume its `AbortSignal`. Otherwise the page's observer
leaving during that fetch, as React StrictMode does in development, cancels and
reverts it, and the loader resolves with the outdated palette. The local
catalogue seeds contain colours extracted from
their thumbnails with the same 128px browser helper.

The detail toolbar offers a palette action that saves the set's resolved
primary and accent as the user's palette preference. A preference without an
accent uses the generated tertiary. The preference also records whether the
primary was assigned, so the saved palette keeps the chroma shown on the page.
Choosing a seed in preferences or restoring the default clears both. Signed-in
users save them in one
settings update; guests retain them in cookies. It uses `useSeedColorTransition`.
It loads the cached palette stylesheet before changing
the preference, then reveals the new global palette through a circular document
view transition centred on the action. The circle reaches the furthest viewport
corner. Loading feedback ends before capture so neither snapshot contains a
frozen spinner. Separately named navigation, card and toolbar snapshots are disabled
for this reveal so they cannot bypass its mask; normal navigation transitions
are unchanged. Image-themed content retains its own palette.
Element CSS transitions are also suppressed during the reveal, so new snapshots
contain settled colours rather than partial fades. Embedded documents apply the
colour without a reveal to avoid a
[Chromium iframe capture crash](https://issues.chromium.org/issues/588009504).
Reduced motion and browsers without View Transitions also apply the colour
without the reveal. Keyboard focus remains on the action, and preference save
failures use the existing rollback and snackbar behaviour.

The shared `useImagePaletteSeed` helper ignores stale results when its source
changes and logs decoding or CORS failures. `imageUrlToSeedColor` exposes the
same extraction for other browser consumers that do not need the hook.
Neither generates palette styles in the browser; consumers link the stylesheet
endpoint. Extraction is wrapped in `createClientOnlyFn` to keep browser-only
decoding out of server execution. Seed updates are transitions so stylesheet
loading does not hide already-visible content or interrupt keyboard focus.

The dependency is pinned to 0.4.0 with an ESM import patch; see the
[patch ledger](../patches/README.md).

## Extended colours

Named extended colours are generated from Material 500 seeds and the
project-specific beige seed (`#d6c3a3`), each with matching `on-*` roles and
lightness flags for all supported contrast levels. Run
`vp run generate-palette` after changing the seeds or the generator.

The global palette includes only the [harmonised](#harmonised-extended-colours)
ones. The original names, such as `--md-extended-color-red-color-container`,
preserve the seed's hue and chroma. Only the colour picker's presets need them,
so they're in `preset-colors.gen.css` beside the picker, which links it so that
other pages don't load it. They apply inside elements with a
`data-preset-colors` attribute.

When JavaScript needs the generated values, use `extendedColorTokens` for a
stored colour code's optional hex value. It
returns the four matching `color`, `onColor`, `colorContainer`, and
`onColorContainer` roles as `light-dark()` values, using the supplied colour's
own hue and chroma without harmonising it to the image palette. It accepts the
same lowercase opaque `#rrggbb` format and throws `RangeError` for invalid input.

```tsx
import { extendedColorTokens } from "#/shared/lib/palette/extended-color";

const tokens = extendedColorTokens("#ff0000", "high");
const swatch = (
  <span style={{ backgroundColor: tokens.colorContainer, color: tokens.onColorContainer }}>
    Red
  </span>
);
```

As with image palettes, the optional contrast argument is `standard` (the
default), `medium`, or `high`. The caller selects the active contrast; an
ancestor must provide the appropriate `color-scheme`. The generated roles are
display colours, not a guarantee of a physical colour match. Do not rely on
colour alone to convey meaning.

For rendered content, prefer linking `/extended-colors/v1/<hex>.css` using the
lowercase hex without `#`, and add `data-extended-color="<hex>"` to the element
using the colours:

```tsx
<link rel="stylesheet" href="/extended-colors/v1/ff0000.css" />
<span data-extended-color="ff0000">Red</span>
```

```css
[data-extended-color] {
  background: var(--md-extended-color-color-container);
  color: var(--md-extended-color-on-color-container);
}
```

The stylesheet supplies `--md-extended-color-color`, `--md-extended-color-on-color`,
`--md-extended-color-color-container`, and `--md-extended-color-on-color-container`.
It also supplies each role's lightness flags and alias for foreground grade.
Like palette stylesheets, it follows the inherited `color-scheme` and the
project's contrast selectors, rejects non-canonical hex values, and is cached
immutably for one year. Increment its `v1` URL when its generated output
changes. Link each needed colour stylesheet once; different colours can be used
on the same page without changing the global theme.
`ColourChip` uses the colour's original hue and chroma.

Open **Foundations / Extended Colour / Colour Tokens** in Storybook to choose
a source colour and compare the four roles with the theme and contrast
toolbars. The demo loads the extended-colour stylesheet endpoint, applies its
variables to the swatches and chip, and reads those variables for the value
labels. The displayed values include both light and dark colours.

## Harmonised extended colours

Semantic and decorative colours follow the surrounding palette's hue instead of
keeping their seed's. For each named colour, the global palette also includes
`--md-extended-color-<name>-harmonized-<role>` and
`--md-extended-color-<name>-harmonized-styled-<role>`, with the same roles and
lightness flags as the original colours. The styled variant uses the palette's
[colour style](#colour-styles), for decorative uses such as avatars and chips. Material Color Utilities'
`Blend.harmonize` rotates each seed's hue towards the source colour by at most
15° before generating the roles. Globally, the source is the default theme's
primary.

### Choosing harmonised or original colours

Each type of extended colour makes two separate choices: whether its hue shifts
towards the surrounding palette, and whether it keeps its seed's chroma or takes
the colour style's, which is 36 in the tonal style.

| Type              | Hue     | Chroma      | Used for                                                                                    |
| ----------------- | ------- | ----------- | ------------------------------------------------------------------------------------------- |
| Original          | Seed's  | Seed's      | Colour picker presets, keyset colour chips and the keyset form's seed swatches              |
| Harmonised        | Shifted | Seed's      | Status statistics tiles and status charts                                                   |
| Harmonised styled | Shifted | The style's | Status and shipping chips, avatars, and the autofill tint of text fields and the search bar |

Choose the first that applies:

1. **Use a system role**, such as `--md-sys-color-error`, when one fits. Reach
   for an extended colour only when the system roles don't cover the meaning.
2. **Keep the original** when the colour itself is the information, because users
   judge or choose it. Harmonising it would misrepresent the colour. Original
   colours can clash with the palette around them.
3. **Harmonise** when the hue carries a meaning, such as a status. It stays vivid
   and recognisable, which suits charts, where colour tells items apart, while
   sitting within the palette. It no longer represents a real colour accurately.
4. **Harmonise with the styled variant** when the colour is decorative or fills a
   large, quiet surface, such as a chip whose label carries its meaning. Every
   colour has a similar strength, so none stands out, except that grey stays grey.

For example, these are the `color` roles in the default light theme at standard
contrast:

| Type              | Red       | Grey      |
| ----------------- | --------- | --------- |
| Original          | `#bb1614` | `#5e5e5f` |
| Harmonised        | `#a53c00` | `#5e5e5f` |
| Harmonised styled | `#8f4d31` | `#5e5f5f` |

Lightness always comes from the role, theme and contrast setting, so even an
original colour doesn't match its seed exactly: Material's red 500 is `#f44336`.
Never rely on colour alone to convey meaning.

Inside a `[data-palette]` scope, link `/harmonized-colors/v3/<style>/<primary-hex>.css`
alongside the palette stylesheet. It redeclares every harmonised role for
palettes with that primary and style, with or without a custom tertiary seed, so
link one stylesheet for each pair. Without it, the scope inherits its ancestor's
harmonised colours. It also includes the
[status chart colours](keyset-status-colours.md#chart-colours). The theme declares the `-is-light` aliases on
`[data-palette]`. `hexToHarmonizedColorStylesheet` in
`src/shared/lib/palette/harmonized-color-stylesheet.ts` builds the same CSS, and
`namedExtendedColorTokens` returns either family's values in JavaScript.

The stylesheet is kept apart from the palette stylesheet because it is several
times larger. Link it only where harmonised colours render: the saved user
palette, keyset detail pages and admin user list items whose palette comes
from the avatar colour. An avatar image hides the coloured initial, so items
seeded from the image don't link it. Keyset cards and list items don't link it
either. `keysetPalette` returns its URL as `harmonizedHref`.

The preference preview generates the palette in the browser on every change.
It takes far longer to generate harmonised colours, so it generates them only
once the preview colour pauses. They target `body[data-palette]`, which keeps
their stylesheet unchanged while the palette changes; nested keyset scopes keep
their own. Until a preview colour settles, the page inherits the default
harmonised colours. The seed colour reveal loads both stylesheets before
capturing the new palette, but applies the colour even if only the harmonised
stylesheet fails.

## Storybook demo

Open **Foundations / Image Palette / Custom Tertiary** to compare the
generated tertiary palette with one from a custom tertiary seed, and with one that
keeps the primary seed's chroma.
Edit either seed and use the theme and contrast controls to explore the
generated roles.

Open **Foundations / Image Palette / Keyset Colours** to see how typical keyset
colours look as thumbnail seeds and as assigned colours.

Open **Foundations / Image Palette / Colour Styles** to compare the default theme
and assigned keyset colours in each [colour style](#colour-styles).

Open **Foundations / Image Palette / Uploadable Image** to upload a local image
and preview its palette on a card and buttons. Extraction uses a thumbnail with
a longest edge of 128px; the card displays the original image and loads the
palette stylesheet for the extracted seed. The image stays in the browser, and
object URLs are released when replaced, reset, or unmounted.
Invalid or fully transparent images produce an accessible error message.
An image with no suitable colors still appears on a card using the default theme.

Use the variant control to compare filled, elevated, and outlined cards, and the
theme and contrast toolbars to compare palettes. System contrast follows
`prefers-contrast: more`, matching the global theme. The generated palette is
scoped to the card, and CSS handles theme and contrast changes. **Reset image**
restores the default card; the favourite button demonstrates a local toggle
without saving anything.
