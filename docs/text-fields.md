# Text fields

`TextField` is a filled or outlined MD3 Expressive field built around a native
input, or a native textarea when `multiline` is true. Filled is the default.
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

Use filled fields by default, following
[MD3's guidance](https://m3.material.io/components/text-fields/guidelines).
Use outlined fields only where a filled container would have low contrast
against its surroundings.

- **Dialogs and sheets** use outlined fields. The surface-container fill
  barely differs from their surfaces, so pass `variant="outlined"`, or
  `textFieldVariant="outlined"` to pickers, for every field inside one.
  `ModalDatePicker` and `DateRangePicker` default their text entry to
  outlined because it renders inside their own dialog. `SortControls` and
  `FilterControls` always use outlined fields, as they only appear in the sort
  dialog and the explore filter sheet.
- **Expanded list items** use outlined fields too. An expanded item's
  container is as tonal as a filled field, such as the designer record field in
  the admin users list.
- Everywhere else, including long forms and pages, keep the filled default.

Use one variant per form. Both variants provide the same functionality.
See [MD3 text-field accessibility](https://m3.material.io/components/text-fields/accessibility).

## API and accessibility

- Omit `variant`, or set `variant="filled"`, for a filled container. Set
  `variant="outlined"` for an unfilled container with an outline. `AutocompleteField`, `ColorField`, and `MarkdownEditor` accept the same
  option. Date and time field pickers and `ColorPicker` use `textFieldVariant`
  for their composed text fields.
- `label` is required and uses a real `label`/`input` relationship. Required
  fields are marked as the surrounding
  [field requirements](field-requirements.md) specify: an asterisk by default.
  Native `required` exposes the state to assistive tech. `aria-required` is
  marked the same way without enabling native input validation, for composites
  whose selected value is validated separately.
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
- `prefix` and `suffix` add short text before or after a single-line input,
  such as a currency symbol or unit. They appear with the floating label, 2px
  from the input text, so they don't crowd the resting label. Both join the
  input's description, before its supporting text, so assistive technology
  reads them too. Pass `readPrefix={false}` when the prefix only restates the
  value's format, such as the `#` of a hex colour, so it isn't read out.
- `leadingIcon` is decorative unless `interactiveLeadingIcon` is set for a labelled control.
  `trailingIcon` accepts a decorative `MdSymbol` or
  an accessible standard-color `IconButton`, such as a clear or password-visibility action.
  Hide other decorative SVGs with `aria-hidden`; don't hide interactive actions.
  Trailing content becomes inert when the field is disabled.

Both variants float the label inside the container, above the input, so
outlined fields have no notch. An ARIA-hidden element draws the outline and the
focus indicator. The visible label floats from CSS focus, populated and
autofill states. No React state mirrors the input value,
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

## Spacing and connected fields

Separate neighbouring fields by `--md-comp-text-field-between-space` (20px) in both
directions. Connect up to three closely related fields, such as a month and
year, by placing them `--md-comp-text-field-connected-between-space` (2px) apart and setting
`connectedEdges` on each field to the sides that meet a neighbour:

```tsx
<div style={{ display: "flex", gap: "var(--md-comp-text-field-connected-between-space)" }}>
  <TextField label="Month" connectedEdges={["inline-end"]} />
  <TextField label="Year" connectedEdges={["inline-start"]} />
</div>
```

Connected edges use extra-small (4px) corners; outer corners stay large.
Edges are `inline-start`, `inline-end`, `block-start` and `block-end`, so a
middle field in a group of three sets both sides.

Each layout sets its own edges. When a group wraps or stacks at some widths,
set the corner properties `--md-comp-text-field-container-shape-start-start`,
`--md-comp-text-field-container-shape-start-end`, `--md-comp-text-field-container-shape-end-start` and
`--md-comp-text-field-container-shape-end-end` from the layout's CSS instead of passing
`connectedEdges`, and reset them to `initial` where the fields separate. The
keyset form's profile, colourway and revision row does this: connected side by
side, and separate fields 20px apart once stacked, where the add profile button
falls between them.

Connected groups:

- `ImpreciseDatePicker`: month or quarter and year.
- `DateRangePicker` text entry: start and end dates.
- Colour dialog: colour system and code.
- Kit price dialog: amount and currency.
- Keyset form: profile, colourway and revision, while in one row.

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
expanded field. Focused, populated and placeholder labels float inside the
container above the text. Enter inserts a newline; native constraints, form submission and reset
continue to work. Controlled values use ordinary textarea `onChange` events.

MD3 recommends fixed-height, vertically scrolling text areas on the web.
This component deliberately adapts that guidance to the requested bounded
auto-growing field, retaining its typography, spacing, outline and state colors.
Manual vertical resizing remains available. Browsers without `field-sizing`
fall back to a three-line, resizable scrolling textarea; no value-mirroring
JavaScript or measurement observer is needed.

## Measurements and color roles

| Part                               | Measurement / token                                                  |
| ---------------------------------- | -------------------------------------------------------------------- |
| Container                          | 56px default minimum height; surface-container fill or transparent   |
| Multiline container                | 3-10 body-large lines plus vertical padding, constrained to viewport |
| Corners                            | Large, 16px, on every corner of both variants                        |
| Outline                            | Outlined: 1px; focused: 2px. Filled: none; focused: 2px              |
| Input and resting label            | Body large, 16px / 24px                                              |
| Floating label and supporting text | Body small, 12px / 16px                                              |
| Input vertical padding             | 16px each side; with a floating label, 24px top / 8px bottom         |
| Floating label                     | 8px from the top of the container, aligned with the input            |
| Horizontal padding                 | 16px, with or without icons                                          |
| Decorative icons                   | 24px; 16px from the edge and from the text                           |
| Supporting text                    | 2px below the container, 16px inset                                  |

Density changes the container to 48px/56px/64px without scaling type or icons.
Larger text can grow the container further. Interactive trailing buttons use a
48px slot with a 4px end inset, keeping their icon 16px from the edge and from the text.

| State       | Container                               | Outline / label                         | Other roles                                           |
| ----------- | --------------------------------------- | --------------------------------------- | ----------------------------------------------------- |
| Enabled     | Filled: surface-container               | Outline / on-surface-variant            | Input: on-surface; icons and help: on-surface-variant |
| Hover       | 8% on-surface state layer over the fill | Unchanged                               | Unchanged                                             |
| Focus       | Unchanged                               | Primary 2px / unchanged                 | Primary caret                                         |
| Error       | Filled: error-container                 | Error / error                           | Error caret, trailing icon and supporting text        |
| Error hover | 8% state layer over the error fill      | On-error-container / on-error-container | Trailing icon: on-error-container                     |
| Disabled    | Filled: on-surface 4%                   | On-surface 12% / on-surface 38%         | Input, icons and help: on-surface 38%                 |

Filled errors use on-error-container for the input and leading icon.
Focus wins over hover; error wins over normal focus; disabled wins over error.

MD3 Expressive removes the focus indicator. This component keeps a 2px primary
outline on focus, for both variants, so keyboard focus remains clearly visible;
the label keeps its colour, as in MD3 Expressive. Project fonts and squircle corners are
retained. Reduced motion removes container, label and outline transitions.
Forced colours give both variants a 1px outline, a separate Highlight keyboard
outline and GrayText disabled styling.

## References

- [MD3 specs](https://m3.material.io/components/text-fields/specs),
  [guidelines](https://m3.material.io/components/text-fields/guidelines) and
  [accessibility](https://m3.material.io/components/text-fields/accessibility)
- [Google outlined text-field tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-outlined-text-field.scss)
- [Google filled text-field tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-filled-text-field.scss)
- [Google web spacing and overrides](https://github.com/material-components/material-web/blob/main/tokens/_md-comp-outlined-text-field.scss)
- [Kyra Labs web reference](https://m3e.kyralabs.dev/components/text-field/)
