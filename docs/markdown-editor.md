# Markdown editor

`MarkdownEditor` composes the shared secondary tabs and multiline `TextField`
inside an outlined, rounded container. Edit and Preview are separate panels;
switching tabs preserves the native textarea and its selection.
The label appears above the tabs in both modes and remains associated with the textarea.
Set `variant="filled"` to use a filled text field; the default is `"outlined"`.

The Markdown components live together under `shared/components/markdown` and
appear under `Components/Markdown` in Storybook. Existing editor consumers
should replace the old `#/shared/components/markdown-editor` import with
`#/shared/components/markdown/editor`; the editor props are unchanged.

```tsx
import { useState } from "react";

import { MarkdownEditor } from "#/shared/components/markdown/editor";

function DescriptionEditor() {
  const [description, setDescription] = useState("");

  return (
    <MarkdownEditor
      label="Description"
      name="description"
      value={description}
      onValueChange={setDescription}
    />
  );
}
```

## State and forms

The caller can own `value` and handle `onValueChange(string)`, or omit `value`
and supply an optional `defaultValue` (empty by default). `onValueChange` is
optional. Use a string, including `""` for an empty controlled editor.
Controlled updates also update Preview.
The component doesn't save, fetch or upload content.
Its local slice models Edit, Preview and revealing an invalid field, with one
active formatting or validation message. Reset clears that editing state in
one transition; native form value ownership remains separate.

`name`, `form`, `required`, `minLength`, `id`, `ref`, `maxLength`, `placeholder` and `onBlur` reach the native
textarea. `className`, `style` and `dir` apply to the editor wrapper. A named,
enabled textarea remains in form data while Preview is selected. Native
validation reveals Edit and focuses the invalid textarea after any panel
transition. Reset restores `defaultValue`, clears feedback and selects Edit,
without emitting changes. Controlled values remain authoritative; cancelled
resets preserve edits and the selected tab. See [Native forms](native-forms.md).
The wrapper has a 400px minimum inline size, capped to the viewport width minus
32px on narrow screens. The tab row spans the wrapper's full inline size.
While Preview is selected, the editor is capped to its container's block size
and the Preview panel scrolls vertically when its content does not fit. The
panels extend to the wrapper's border, so the scrollbar meets its edge. Wide
content, such as tables or code, scrolls horizontally inside the preview rather
than adding a horizontal scrollbar to the panel. Edit always keeps
its full height so the toolbar and field are never clipped.

`disabled` prevents editing and excludes the field from form data; `readOnly`
retains focus and form submission. Both allow Preview. Native constraints provide
browser validation; callers may also supply `error`. The shared `TextField`
renders feedback with the textarea in Edit.
`supportingText` replaces the default Markdown hint, and caller-provided
`aria-describedby` IDs are preserved. Help, validation and formatting-limit
messages are hidden while Preview is selected and return with the field in Edit.
Switching panels smoothly resizes the container alongside the shared tab
transition; reduced-motion preferences disable the animation.

## Formatting toolbar

The Edit panel composes standard `ButtonGroup`s with tonal `IconButton`s for
bold, italic, strikethrough, inline code, headings, quotes, fenced code blocks,
bulleted/numbered/task lists and links. The heading button opens a
`Menu` of levels 1–6; choosing a level replaces any existing heading level on
the selected lines, and choosing the current level removes it. These are
insertion actions,
not persistent rich-text toggles; no formatting mode is left switched on.
Bold, italic, strikethrough and line prefixes can remove matching formatting.

Inline actions wrap the selection, and block actions affect complete selected
lines. If every selected line already matches the block format, applying it
removes the prefix; otherwise, matching lines remain unchanged and only the
other lines are formatted. Mixed numbered lists restart at 1, and existing
task items keep their checked state. Empty selections insert editable
placeholders. The link action selects
the URL for replacement. Manually entered Markdown images still render in Preview.
Fenced code chooses a fence longer than backticks in the selection.
Actions return focus and the relevant selection to the textarea after the
controlled update. A format that would exceed `maxLength` is rejected with a
visible explanation instead of being truncated.

The labelled toolbar is one Tab stop. Left/Right moves across all groups and
wraps, respecting RTL; Home/End reach the first/last action. The heading menu
keeps its own Up/Down navigation and is excluded from toolbar navigation.
Native `focusgroup`
handles this where supported, with a roving-tabindex fallback elsewhere.
Disabled and read-only editors expose the commands as unavailable. Groups wrap
as complete units on narrow screens rather than scrolling or splitting their
buttons, preserving full touch targets and focus outlines. CSS `gap` separates
groups without leading separators or row-start padding. Native
`flex-wrap: balance` evens out the rows where supported, falling back to ordinary
wrapping in other browsers.

## Preview

The Preview tab uses the shared [MarkdownPreview](markdown-preview.md) component
for safe GFM rendering, body typography and horizontal overflow containment.
Use that component anywhere else the UI displays Markdown so rendering stays
consistent with the editor. Generated Markdown elements otherwise retain their
browser styles.

The editor owns panel spacing, minimum height and vertical scrolling. Empty
content uses the shared `EmptyState` component. Tabs retain the shared keyboard, focus,
density, contrast and reduced-motion behaviour: arrow keys move focus and
Enter/Space selects.

There is no standalone MD3 Markdown-editor specification. This composition
uses the existing [tabs](tabs.md) and [text fields](text-fields.md), following
their documented MD3 measurements rather than inventing a competing control.
