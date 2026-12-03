# Markdown editor

`MarkdownEditor` composes the shared secondary tabs and multiline `TextField`
inside an Expressive rounded surface. Edit and Preview are separate panels;
switching tabs preserves the native textarea and its selection.

```tsx
import { useState } from "react";

import { MarkdownEditor } from "#/shared/components/markdown-editor";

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

The caller owns `value` and handles `onValueChange(string)`. Use a string,
including `""` for an empty editor. Controlled updates also update Preview.
The component doesn't save, fetch or upload content.

`name`, `id`, `ref`, `maxLength`, `placeholder` and `onBlur` reach the native
textarea. `className`, `style` and `dir` apply to the editor wrapper. A named,
enabled textarea remains in form data while Preview is selected. Reset the
caller's value when resetting a controlled form.
The wrapper has a 400px minimum inline size, capped to the viewport width minus
32px on narrow screens. The tab row spans the wrapper's full inline size.
While Preview is selected, the editor is capped to its container's block size
and the Preview panel scrolls vertically when its content does not fit. The
panels extend to the wrapper's border, so the scrollbar meets its edge. Wide
content, such as tables or code, scrolls horizontally inside the preview rather
than adding a horizontal scrollbar to the panel. Edit always keeps
its full height so the toolbar and field are never clipped.

`disabled` prevents editing and excludes the field from form data; `readOnly`
retains focus and form submission. Both allow Preview. Callers own validation
and supply `error`; the shared `TextField` renders it with the textarea in Edit.
`supportingText` replaces the default Markdown hint, and caller-provided
`aria-describedby` IDs are preserved. Help, validation and formatting-limit
messages are hidden while Preview is selected and return with the field in Edit.
Switching panels smoothly resizes the container alongside the shared tab
transition; reduced-motion preferences disable the animation.

## Formatting toolbar

The Edit panel composes standard `ButtonGroup`s with tonal `IconButton`s for
bold, italic, strikethrough, inline code, headings, quotes, fenced code blocks,
bulleted/numbered/task lists, links and images. The heading button opens a
`Menu` of levels 1–6; choosing a level replaces any existing heading level on
the selected lines, and choosing the current level removes it. These are
insertion actions,
not persistent rich-text toggles; no formatting mode is left switched on.
Bold, italic, strikethrough and line prefixes can remove matching formatting.

Inline actions wrap the selection, and block actions affect complete selected
lines. Empty selections insert editable placeholders. Link and image actions
select the URL for replacement; image insertion writes Markdown, not an upload.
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

[react-markdown](https://github.com/remarkjs/react-markdown) renders Markdown as
React elements using unified, remark and rehype, without `dangerouslySetInnerHTML`.
It supports CommonMark; the existing
[remark-gfm](https://github.com/remarkjs/remark-gfm) dependency adds tables,
task lists, strikethrough, autolinks and footnotes.

The renderer was chosen for its standards-based parser, React integration,
safe defaults and maintained unified ecosystem. Its repository is not archived
and showed upstream activity in October 2026 when selected. The tradeoff is
a parser dependency graph rather than a tiny handwritten formatter.

Raw HTML is omitted (`skipHtml`); the renderer's default safe URL transformation
is retained. No raw-HTML plugins or custom URL bypasses are enabled. Markdown
images can still request remote URLs; this is not a network-isolation boundary.
Code blocks are plain text, without syntax-highlighting dependencies.

Preview currently leaves generated Markdown elements unstyled; typography,
links, tables, code and image presentation will be handled separately. Only
the containing panel has spacing and overflow containment. Empty content uses
the shared `EmptyState` component. Tabs retain the shared keyboard, focus,
density, contrast and reduced-motion behaviour: arrow keys move focus and
Enter/Space selects.

There is no standalone MD3 Markdown-editor specification. This composition
uses the existing [tabs](tabs.md) and [text fields](text-fields.md), following
their documented MD3 measurements rather than inventing a competing control.
