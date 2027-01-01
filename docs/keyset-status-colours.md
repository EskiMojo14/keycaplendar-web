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
`keysetStatusChartColor(status)`. It mixes each family's harmonised `color`
towards its `color-container` by a per-status amount for light and dark themes,
so neighbouring statuses in enum order stay apart with and without colour-vision
deficiency. The amounts were checked on the default palette for: lightness band, chroma floor (Closed is a deliberate
neutral), adjacent colour-vision and normal-vision separation, and 3:1
contrast against `surface`. Segments also keep a 2px gap of the container
colour between them, so they stay distinct when a seed colour moves their hues.
Recheck the amounts if a status's family changes.
