# File inputs

`FileInput` combines a native file picker with a drop zone. It uses project
Material colour, shape and typography tokens; the drop-zone layout is a project
adaptation rather than a specified MD3 component.

```tsx
import { FileInput } from "#/shared/components/file-input";

<FileInput
  label="Keyset images"
  name="images"
  accept="image/*"
  multiple
  supportingText="Choose images to add to your keyset."
  onChange={(event) => console.log(event.currentTarget.files)}
/>;
```

Clicking the drop zone opens the native picker. The visible native input remains
keyboard accessible and participates in
`FormData`, native required validation and form reset. Dropped files replace
the current selection and trigger the same `onChange` as the picker. A
single-file input rejects a multiple-file drop and keeps its previous selection.
Disabled inputs, including those in a disabled fieldset, cannot accept drops.

`size` selects `small`, `medium` (the default), or `large`. It changes the
drop zone's padding, spacing and icon size without changing its width.
The surrounding density preset adjusts vertical padding and the picker button
height while retaining a 48px input target. Density does not change the icon,
text, horizontal padding or size variant.

`accept` is a picker hint, not validation; drops are not filtered by type.
Validate file content and size before use, and on the server when uploading.
Use `error` for caller-owned validation feedback; it replaces supporting text
and is associated with the input. `className`, `style` and `dir` apply to the
component; other native input props and the ref apply to the file input.
