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

## File or URL

`FileOrUrlInput` combines a single-file picker and a URL text field with
a connected source selector inside an outlined container. Its label stays above
the selector and focuses the active field. Its controlled value is a `File`, a URL string, or `null` for
an empty file selection. Switching sources retains the current value and preview
until the user enters a URL, clears it, or chooses a file. Switching back
shows the retained value; separate drafts are not kept after replacement.
Optional children appear inside the container between the label and selector, for
caller-owned content such as an image preview.

```tsx
import { useState } from "react";

import { FileOrUrlInput } from "#/shared/components/file-or-url-input";
import type { FileOrUrlValue } from "#/shared/components/file-or-url-input";

function ImageInput() {
  const [image, setImage] = useState<FileOrUrlValue>(null);

  return (
    <FileOrUrlInput
      label="Keyset image"
      name="image"
      accept="image/*"
      value={image}
      onValueChange={setImage}
    />
  );
}
```

Only the current value submits under `name` and participates in native
validation, even when its source is not selected. Submitting an invalid retained
URL selects the URL field for correction. An empty optional file input submits the
browser's empty `File` when File is selected.
`required`, `disabled`, `form`, `supportingText`, and `error` apply to either
choice; `accept` applies to files, while `placeholder` and `variant` apply to
the URL field. The ref exposes the native input for the submitted value.
Invalid retained values are revealed before a custom form library focuses its
validation errors. The `form` attribute supports an external form. A reset leaves
the controlled value unchanged unless the parent updates it in `onReset`;
cancelled resets do not change it. File uploads require a multipart form
encoding when submitting directly to a server. Validate files and URLs on the
server before using them.
