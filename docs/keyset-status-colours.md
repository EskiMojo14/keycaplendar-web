# Keyset status colours

Each keyset status has one colour family, in
[`keysetStatusColors`](../src/shared/constants/keyset-status.ts), so a status
has the same hue on its chip, its statistics tile and its chart segment.
Colours carry the status's tone:

| Status         | Family | Why                            |
| -------------- | ------ | ------------------------------ |
| Interest check | purple | Exploratory, not yet committed |
| Future         | amber  | Anticipation: coming soon      |
| Live           | green  | Open now                       |
| Closed         | grey   | Past, and the neutral majority |
| Cancelled      | red    | Something went wrong           |

All of them are [harmonised extended colours](image-palettes.md#harmonised-extended-colours),
as statuses are semantic, so their hues shift a little with the seed colour.
Statistics tiles fill with the family's `color-container` and use its
`on-color-container` for text, and [chart colours](#chart-colours) mix the same
family. These stay the same in every [colour style](image-palettes.md#colour-styles),
because colour is the main way to tell the statuses in a chart apart.

Status chips use the `-harmonized-styled` roles instead, whose chroma follows the
colour style. Their label and icon carry the meaning, so their colour is decorative.

## Chart colours

Charts that place statuses side by side, such as the status bar, use
`keysetStatusChartColor(status)`. It returns the `--md-sys-color-chart-status-<status>`
system colour, which `statusChartColorTokens` in
[`status-chart-colors.ts`](../src/shared/lib/palette/status-chart-colors.ts) generates
for the default theme and the harmonised-colour stylesheets.

Each colour is a tone of its family's harmonised tonal palette, where 0 is black and 100
is white. Statuses alternate between a strong and a soft tone in enum order, so
neighbours differ in lightness as well as hue:

| Contrast | Light: strong, soft | Dark: strong, soft |
| -------- | ------------------- | ------------------ |
| Standard | 35, 55              | 50, 70             |
| Medium   | 30, 50              | 60, 80             |
| High     | 20, 45              | 65, 90             |

Interest check, Live, and Cancelled are strong; Future and Closed are soft. Three rules
set the tones:

- **Neighbours are at least 20 tones apart.** Tone is perceived lightness, so the
  difference survives colour-vision deficiency and changes of hue from harmonising.
- **Every tone has at least 3:1 contrast against `surface`,** in every colour style.
- **Both grow, or hold, as the contrast setting rises.** The `color` and
  `color-container` roles aren't used, because higher contrast moves them closer together.

Across 12 varied seeds, neighbours have a difference (OKLab × 100) of at least 13 with
simulated protanopia or deuteranopia, against a target of 8, and at least 19 with
normal vision, against a target of 15.

Statuses that aren't neighbours can share a tone, and they meet when those between them have no sets.
Segments therefore keep a 2px gap of the container colour between them, and the figures
are always shown beside the chart. Recheck the tones if the order of the statuses or a family changes.
