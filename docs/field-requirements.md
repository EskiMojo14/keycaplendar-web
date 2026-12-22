# Field requirements

Every form identifies its required fields, following
[MD3 text-field accessibility](https://m3.material.io/components/text-fields/accessibility).
Choose how from the balance of required and optional fields:

- **Most fields are required**: omit asterisks and describe each optional field
  as "Optional". A form whose fields are all required shows no marks.
- **Most fields are optional**: mark required fields with an asterisk and
  explain it with `RequiredFieldsKey` at the top of the form. Alternatively,
  describe each required field as "Required" instead.

When a form has as many required as optional fields, describe the optional ones.

## Choosing the marking

Wrap a form in `FieldRequirements` to set its marking. Without one, fields use
asterisks.

```tsx
import { FieldRequirements, RequiredFieldsKey } from "#/shared/components/field-requirements";

<FieldRequirements marking="optional">
  <form>
    <TextField label="Name" required />
    <TextField label="Country code" supportingText="e.g. GB" />
  </form>
</FieldRequirements>;

<FieldRequirements marking="asterisk">
  <form>
    <RequiredFieldsKey />
    {/* … */}
  </form>
</FieldRequirements>;
```

| Marking    | Required fields                   | Optional fields                   |
| ---------- | --------------------------------- | --------------------------------- |
| `asterisk` | Asterisk after the label          | Unmarked                          |
| `optional` | Unmarked                          | "Optional" before supporting text |
| `required` | "Required" before supporting text | Unmarked                          |

The requirement word joins a field's own supporting text with a comma, such as
"Optional, e.g. GB". The supporting text's first letter is lowercased to
continue the sentence unless it begins an acronym, such as "GMK". An error
replaces both, as it replaces ordinary supporting text. Asterisks are hidden from
assistive technology, which reads native `required` or `aria-required` instead.

Set the marking per form, not per page: a dialog opened from a form sets its own.

## Components that follow the marking

`TextField`, and everything built on it, `FileInput`, `FileOrUrlInput`,
`MarkdownEditor` and `PrecisionDatePicker` read the marking for their labels and
supporting text. Use `useFieldRequirement` from
`#/shared/components/field-requirements/use-field-requirement`, or
`RequiredIndicator` for a label's asterisk, in a new control that shows its own
label or supporting text.

Composites whose inner fields become required as the user types, such as
`ImpreciseDatePicker` and `FileOrUrlInput`, wrap those fields in
`FieldRequirementScope`. Inner fields are then marked from the composite's own
`required` prop, so "Optional" does not disappear once one part is filled in.

Helper fields that belong to a picker rather than the form, such as the modal
date picker's Date input, the date range dialog's fields and `ColorPicker`'s hex
and HCT channel fields, are wrapped in `UnmarkedFields`. They show neither an
asterisk nor "Optional" or "Required" text, whatever the surrounding marking.
