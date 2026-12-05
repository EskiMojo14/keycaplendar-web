# Selection typography

Use the emphasized variant of the relevant MD3 typography token for text that
communicates a selected state. Prefer the defined regular/emphasized token pair
over an ad hoc font weight, and keep the state clear without relying on color
alone.

## Shared label treatment

Always wrap labels that switch between regular and emphasized typography in the
shared
[`WillEmphasize`](../src/shared/components/will-emphasize/index.tsx) component.
Use it even when the containing control already has a fixed width. This keeps
width reservation and motion consistent rather than making each consumer decide
whether its current layout needs protection.

The helper's pseudo-elements, inside an `aria-hidden` measurement layer, reserve
both regular and selected widths without duplicating the accessible label.
Only its visible text transitions font weight and letter spacing, using the
shared fast-effects motion tokens. The measuring styles stay static.
`prefers-reduced-motion: reduce` switches the text immediately.

The consuming component still owns selection and applies its regular/selected
font variables. Do not also transition typography on the parent: inherited
intermediate values would interfere with the helper's transition. Other
transitions, such as colour and shape, remain with the consumer.

Provide the regular and selected font and letter-spacing values on an ancestor.
Use those variables for the visible text's actual declarations too, rather than
repeating the underlying tokens, so its measuring and visible styles cannot
drift:

```css
.label-owner {
  --unselected-font: var(--md-sys-typescale-title-small);
  --unselected-font-letter-spacing: var(--md-sys-typescale-title-small-letter-spacing);
  --selected-font: var(--md-sys-typescale-emphasized-title-small);
  --selected-font-letter-spacing: var(--md-sys-typescale-emphasized-title-small-letter-spacing);

  font: var(--unselected-font);
  letter-spacing: var(--unselected-font-letter-spacing);
}
```

Apply the selected values in the component's selected-state rule and wrap the
label:

```css
.label-owner[aria-selected="true"] {
  font: var(--selected-font);
  letter-spacing: var(--selected-font-letter-spacing);
}
```

```tsx
<WillEmphasize>{label}</WillEmphasize>
```

`WillEmphasize` measures string and number children. Rich React elements still
render and inherit the visible text transition, but do not provide measurement
text. Prefer wrapping the plain-text label inside rich content when width
reservation is needed; do not add nested helpers around the same label, because
their inherited typography transitions would interfere with one another.
