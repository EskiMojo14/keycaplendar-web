# Text fields

`TextField` is an outlined or filled MD3 field built around a native input, or
a native textarea when `multiline` is true. Outlined is the default.
It preserves native editing, selection, autofill, constraints and form submission.

```tsx
import { TextField } from "#/shared/components/text-field";

<TextField
  label="Keyset name"
  name="keyset"
  required
  supportingText="Use the public name."
  value={name}
  onChange={(event) => setName(event.currentTarget.value)}
  error={nameError}
/>;
```

## Choosing a variant

Choose the field's visual emphasis for its context, following
[MD3's guidance](https://m3.material.io/components/text-fields/overview):

- **Filled** fields stand out more, making them useful in dialogs and short forms.
- **Outlined** fields are less prominent and can simplify longer forms with
  many fields.

These are guidelines rather than strict form-length thresholds. Use one variant
consistently within a section; different sections of the same interface can use
different variants. This also applies to fields inside pickers and other composites.
Both variants provide the same functionality. Check that the chosen field is
clearly distinguishable from its surroundings; an outlined field can help in
contexts where its outline has at least 3:1 contrast against the background.
See [MD3 text-field accessibility](https://m3.material.io/components/text-fields/accessibility).

## API and accessibility

- Set `variant="filled"` for a filled container with a bottom indicator and an
  internal floating label. Use `variant="outlined"` or omit it for the outlined
  field. `AutocompleteField`, `ColorField`, and `MarkdownEditor` accept the same
  option. Date and time field pickers and `ColorPicker` use `textFieldVariant`
  for their composed text fields.
- `label` is required and uses a real `label`/`input` relationship. Required
  fields show an asterisk; native `required` exposes the state to assistive tech.
  `aria-required` also shows the asterisk without enabling native input
  validation, for composites whose selected value is validated separately.
- Native input props and refs reach the input, including `name`, `value`,
  `defaultValue`, `onChange`, `autoComplete`, `inputMode` and constraints.
  `className`, `style` and `dir` apply to the whole component.
- `multiline` switches to native textarea props, events and an
  `HTMLTextAreaElement` ref. Input-only props such as `type` are not accepted.
  `SingleLineTextFieldProps` and `MultilineTextFieldProps` describe each mode;
  `TextFieldProps` is their discriminated union. `AutocompleteField` is a
  specialized single-line text field exported from the same module; its
  `AutocompleteFieldProps` are based on `SingleLineTextFieldProps` while keeping
  its suggestion and selection behavior separate. See
  [Autocomplete fields](autocomplete-fields.md).
  Input-only wrappers should extend `SingleLineTextFieldProps`, rather than
  trying to extend the union.
- Types are text, email, number, password, search, tel and url. Use text with
  `inputMode="numeric"` for identifiers or codes that must retain leading zeros.
- `supportingText` is a persistent description. A non-empty `error` string
  replaces it and sets `aria-invalid`. Caller-provided `aria-describedby` IDs
  are retained. Feedback updates use a polite live region.
- Callers own validation timing: validate on blur or submit, not every keystroke.
  Native constraints still block invalid form submissions. `:user-invalid`
  supplies error styling after interaction, not on untouched empty required fields.
- `disabled` uses native disabled behavior. `readOnly` remains focusable and
  included in form data. `aria-disabled` keeps focus available but prevents edits.
  These focusable disabled fields get a separate visible keyboard outline.
- `leadingIcon` is decorative unless `interactiveLeadingIcon` is set for a labelled control.
  `trailingIcon` accepts a decorative `MdSymbol` or
  an accessible standard-color `IconButton`, such as a clear or password-visibility action.
  Hide other decorative SVGs with `aria-hidden`; don't hide interactive actions.
  Trailing content becomes inert when the field is disabled.

For outlined fields, an invisible, ARIA-hidden fieldset/legend draws a real
notch, without painting a surface-colored patch behind the label. Filled labels
float inside the container instead. The visible label floats from CSS
focus, populated and autofill states. No React state mirrors the input value,
so native form reset and programmatic value updates retain the correct label.

Autofilled fields show the [harmonised](image-palettes.md#harmonised-extended-colours)
tonal light-blue extended container colour across the whole
container, including any icons, instead of the browser's own autofill colour
behind the input alone. Browsers apply that colour with `!important`, so the
input delays its background and text-colour transitions indefinitely to keep
the theme's colours. Error colours still apply to an autofilled field, and a
disabled field shows its disabled colours instead of the tint.

Non-empty supplied placeholders appear whenever the input is empty, with the
label kept floating even when unfocused. Omitted or empty placeholders allow the
resting, un-floated label. Keep labels brief; narrow layouts truncate visual labels
but retain their full accessible name. Supporting/error text wraps.

## Multiline fields

```tsx
<TextField
  label="Description"
  name="description"
  multiline
  defaultValue="First line\nSecond line"
  supportingText="Explain the keyset."
  maxLength={1000}
/>
```

The textarea starts with room for three lines. Native CSS `field-sizing: content`
grows and shrinks it as text changes or wraps, up to ten lines plus the existing
vertical padding. The maximum also accounts for the viewport, reserving 96px
for surrounding content, without going below the three-line minimum. Overflow
scrolls vertically. Width stays fixed to the field; growing text doesn't expand it
horizontally. The component owns line limits rather than exposing `rows` or `cols`.

Without a trailing icon, the textarea owns the inline-end text padding so its
native scrollbar and resize handle sit at the outline rather than 16px inside it.
Fields with a trailing icon retain the separate icon slot.

Labels and icons align with the first line instead of centering within the
expanded field. Focused, populated and placeholder labels float inside filled
fields or into the outlined notch. Enter inserts a newline; native constraints, form submission and reset
continue to work. Controlled values use ordinary textarea `onChange` events.

MD3 recommends fixed-height, vertically scrolling text areas on the web.
This component deliberately adapts that guidance to the requested bounded
auto-growing field, retaining its typography, spacing, outline and state colors.
Manual vertical resizing remains available. Browsers without `field-sizing`
fall back to a three-line, resizable scrolling textarea; no value-mirroring
JavaScript or measurement observer is needed.

## Measurements and color roles

| Part                                   | Measurement / token                                                        |
| -------------------------------------- | -------------------------------------------------------------------------- |
| Container                              | 56px default minimum height; transparent or surface-container-highest fill |
| Multiline container                    | 3-10 body-large lines plus vertical padding, constrained to viewport       |
| Corners                                | Extra small, 4px; filled fields have square bottom corners                 |
| Resting / focused outline or indicator | 1px / 2px                                                                  |
| Input and resting label                | Body large, 16px / 24px                                                    |
| Floating label and supporting text     | Body small, 12px / 16px                                                    |
| Input vertical padding                 | 16px each side; filled floating labels use 24px top / 8px bottom           |
| Horizontal padding without icons       | 16px                                                                       |
| Horizontal padding on an icon side     | 12px                                                                       |
| Decorative icons                       | 24px; 16px from text                                                       |
| Floating-label notch padding           | 4px each side                                                              |
| Supporting text                        | 4px below the container, 16px inset                                        |

Outlined fields reserve half a body-small line above the container for the floating
label (8px at default text size); filled fields keep the label inside. Density changes the container to 48px/56px/64px
without scaling type or icons. Larger text can grow the container further.
Interactive trailing buttons use a 48px slot, preserving 12px icon edge spacing
and 16px icon-to-text spacing.

| State       | Outline / label                         | Other roles                                                              |
| ----------- | --------------------------------------- | ------------------------------------------------------------------------ |
| Enabled     | Outline / on-surface-variant            | Input: on-surface; icons/help: on-surface-variant                        |
| Hover       | On-surface / on-surface                 | Input, icons and help unchanged                                          |
| Focus       | Primary / primary                       | Primary caret; input and icons unchanged                                 |
| Error       | Error / error                           | Error caret, trailing icon and supporting text; input remains on-surface |
| Error hover | On-error-container / on-error-container | Trailing icon: on-error-container; supporting text: error                |
| Disabled    | On-surface 12% / on-surface 38%         | Input, icons and help: on-surface 38%                                    |

Focus wins over hover; error wins over normal focus; disabled wins over error.
Filled fields use an on-surface-variant resting indicator and hovered label,
an 8% on-surface hover layer over the container, and an on-surface 4% disabled
container.
The 2px focus width follows MD3's generated/Compose tokens rather than Material
Web's web-specific 3px override. Project fonts and squircle corners are retained.
Reduced motion removes label/outline transitions. Forced colors provide a
separate Highlight keyboard outline and GrayText disabled styling.

## References

- [MD3 specs](https://m3.material.io/components/text-fields/specs),
  [guidelines](https://m3.material.io/components/text-fields/guidelines) and
  [accessibility](https://m3.material.io/components/text-fields/accessibility)
- [Google outlined text-field tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-outlined-text-field.scss)
- [Google filled text-field tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filled-text-field.scss)
- [Google web spacing and overrides](https://github.com/material-components/material-web/blob/main/tokens/_md-comp-outlined-text-field.scss)
- [Kyra Labs web reference](https://m3e.kyralabs.dev/components/text-field/)
