# Foreground grade

Light text on a dark background looks heavier than dark text on a light
background. We lower the font's `GRAD` axis for light foregrounds so text and
Material Symbols keep a consistent apparent weight. This is based on the
foreground's lightness, not the theme, so white text on a filled button in light
mode is lowered too.

You don't have to do anything in component CSS. Set `color` with palette tokens
as usual.

## How it works

1. **Palette flags.** For each palette token, `vp run generate-palette` emits
   `--<token>-is-light-in-light` and `--<token>-is-light-in-dark` (`0` or `1`)
   for each contrast level. Container and fixed roles change lightness between
   contrast levels, so the flags come from the exported colours instead of the
   role names. `imageToMaterialPalette(s)` emits the same flags plus a
   scheme-resolving `--<token>-is-light` alias. Both use
   [`lightness-tokens.ts`](../src/shared/lib/palette/lightness-tokens.ts): a
   colour counts as light when black text would contrast with it better than
   white text.
2. **Scheme flag.** `theme.css` sets `--md-sys-color-scheme-is-dark` alongside
   `color-scheme`, for both `data-theme` and the system preference. The
   PostCSS plugin emits a calculated `--<token>-is-light` alias only for palette
   tokens used by stylesheet colors. It recalculates those aliases on the root,
   theme, and contrast boundaries, so nested themes and contrast overrides work
   without repeating the calculation after every `color` declaration.
3. **PostCSS pairing.** [`postcss-foreground-lightness`](../config/postcss/postcss-foreground-lightness.ts)
   adds `--md-sys-color-foreground-is-light` after every `color` declaration.
   It uses the first `var()` in the value, so
   `color-mix(…)` and `var(--x, fallback)` work. Custom properties that feed
   `color`, either directly or through other custom properties in the same
   stylesheet, get an `-is-light` twin. So do color-shaped custom properties
   that reference a palette token. A palette token re-pointed to another
   palette token also gets its flags re-pointed.
4. **Grade.** `typography.css` computes `--md-sys-typescale-grade` on every
   element from `--md-sys-typescale-grade-on-light` and `-on-dark`, then applies
   it as `font-variation-settings`. The `font` shorthand resets
   `font-variation-settings`, so the plugin reapplies the grade after each
   `font` declaration. Material Symbols map the same flag to their own grade
   range. An explicit `grade` prop still overrides it.
5. **Monospace weight.** Paper Mono has no `GRAD` axis, so `pre` and `code`
   lower their weight by 50 for light foregrounds instead. Set
   `--md-sys-typescale-mono-weight` on an ancestor to change the weight this
   starts from, such as for code in a heading, rather than setting
   `font-weight` on the code.

## Symbols without a fill variant

Pass `canFill={false}` to `MdSymbol` when a symbol does not change along the
`FILL` axis, such as `history`. An inherited selected-state fill or `fill`
prop then raises its grade to `200` instead. Unselected symbols retain the
foreground-aware grade, and an explicit `grade` prop still takes precedence.
The existing symbol font URL already requests grades through `200`.

```tsx
<MdSymbol canFill={false}>history</MdSymbol>
```

`ShippingOffSymbol` composes the shipping font glyph with a rounded strike, so
its fill, optical size and foreground-aware grade follow `MdSymbol`. It accepts
the same `fill`, `size`, `weight`, `grade` and `opticalSize` controls. The
standalone `local_shipping_off.svg` is a 24px, grade-zero fallback; it can
animate its fill but cannot follow the font's grade, weight or optical size.
The strike and its clearance approximate the rounded off-symbol geometry.

```tsx
import { ShippingOffSymbol } from "#/shared/components/symbol/shipping-off";

<ShippingOffSymbol fill aria-label="Not shipped" />;
```

## Limitations

- Inline `color` or `font` styles bypass PostCSS. If an inline style sets a
  palette colour, also set `--md-sys-color-foreground-is-light`. If it uses the
  `font` shorthand, also set
  `fontVariationSettings: '"GRAD" var(--md-sys-typescale-grade)'`.
- System colour keywords and literal colours don't get a flag. The element
  inherits its parent's flag instead.
- If you need `font-variation-settings` for another axis, include
  `"GRAD" var(--md-sys-typescale-grade)` in the value.
