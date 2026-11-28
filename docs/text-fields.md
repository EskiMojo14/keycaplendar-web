# Text fields

`TextField` is an outlined MD3 single-line field built around a native input.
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

## API and accessibility

- `label` is required and uses a real `label`/`input` relationship. Required
  fields show an asterisk; native `required` exposes the state to assistive tech.
  `aria-required` also shows the asterisk without enabling native input
  validation, for composites whose selected value is validated separately.
- Native input props and refs reach the input, including `name`, `value`,
  `defaultValue`, `onChange`, `autoComplete`, `inputMode` and constraints.
  `className`, `style` and `dir` apply to the whole component.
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
- `leadingIcon` is decorative. `trailingIcon` accepts a decorative `MdSymbol` or
  an accessible standard-color `IconButton`, such as a clear or password-visibility action.
  Hide other decorative SVGs with `aria-hidden`; don't hide interactive actions.
  Trailing content becomes inert when the field is disabled.

An invisible, ARIA-hidden fieldset/legend draws a real notch, without painting
a surface-colored patch behind the label. The visible label floats from CSS
focus, populated and autofill states. No React state mirrors the input value,
so native form reset and programmatic value updates retain the correct label.

Non-empty supplied placeholders appear whenever the input is empty, with the
label kept floating even when unfocused. Omitted or empty placeholders allow the
resting centered label. Keep labels brief; narrow layouts truncate visual labels
but retain their full accessible name. Supporting/error text wraps.

## Measurements and color roles

| Part                               | MD3 measurement                               |
| ---------------------------------- | --------------------------------------------- |
| Container                          | 56px default minimum height; transparent fill |
| Corners                            | Extra small, 4px                              |
| Resting / focused outline          | 1px / 2px                                     |
| Input and resting label            | Body large, 16px / 24px                       |
| Floating label and supporting text | Body small, 12px / 16px                       |
| Input vertical padding             | 16px each side                                |
| Horizontal padding without icons   | 16px                                          |
| Horizontal padding on an icon side | 12px                                          |
| Decorative icons                   | 24px; 16px from text                          |
| Floating-label notch padding       | 4px each side                                 |
| Supporting text                    | 4px below the container, 16px inset           |

The root reserves half a body-small line above the container for the floating
label (8px at default text size). Density changes the container to 48px/56px/64px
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
The 2px focus width follows MD3's generated/Compose tokens rather than Material
Web's web-specific 3px override. Project fonts and beveled corners are retained.
Reduced motion removes label/outline transitions. Forced colors provide a
separate Highlight keyboard outline and GrayText disabled styling.

## References

- [MD3 specs](https://m3.material.io/components/text-fields/specs),
  [guidelines](https://m3.material.io/components/text-fields/guidelines) and
  [accessibility](https://m3.material.io/components/text-fields/accessibility)
- [Google outlined text-field tokens](https://github.com/material-components/material-web/blob/main/tokens/versions/v0_192/_md-comp-outlined-text-field.scss)
- [Google web spacing and overrides](https://github.com/material-components/material-web/blob/main/tokens/_md-comp-outlined-text-field.scss)
- [Kyra Labs web reference](https://m3e.kyralabs.dev/components/text-field/)
