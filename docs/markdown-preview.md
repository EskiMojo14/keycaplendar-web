# Markdown preview

Use `MarkdownPreview` to display Markdown consistently throughout the UI.
`MarkdownEditor` uses the same component in its Preview tab.

```tsx
import { MarkdownPreview } from "#/shared/components/markdown/preview";

<MarkdownPreview value={description} />;
```

`value` is the Markdown string. Standard div props, including `className`,
`style`, `dir`, accessibility attributes and `ref`, apply to the wrapper.
The component owns rendering; it does not accept children, plugins or raw HTML
overrides. Empty content renders no message; callers own any empty state.

## Rendering and safety

[react-markdown](https://github.com/remarkjs/react-markdown) renders Markdown as
React elements using unified, remark and rehype, without `dangerouslySetInnerHTML`.
It supports CommonMark;
[remark-gfm](https://github.com/remarkjs/remark-gfm) adds tables, task lists,
strikethrough, autolinks and footnotes.

The renderer was chosen for its standards-based parser, React integration,
safe defaults and maintained unified ecosystem. Its repository was not archived
and showed upstream activity in October 2026 when selected. The tradeoff is
a parser dependency graph rather than a tiny handwritten formatter.

Raw HTML is omitted (`skipHtml`); the renderer's default safe URL transformation
is retained. No raw-HTML plugins or custom URL bypasses are enabled. Markdown
images can still request remote URLs; this is not a network-isolation boundary.
Code blocks are plain text, without syntax-highlighting dependencies.

## Presentation

The preview uses the project's MD3 Expressive typography, semantic colours and
shape tokens. Headings use the emphasized headline and title roles; paragraphs
and lists use body-large. Project-wide anchor styles provide link colour,
underlines and visible keyboard focus. Quotes and separators use
outline-variant, while code and table headers use surface-container. GFM task
markers use the shared disabled `Checkbox` component. Tables, task lists, images
and code blocks are styled for readable, responsive display, including
horizontal overflow for wide content. The body and its code blocks are focusable
while they overflow, so keyboard users can scroll them in every browser.

`MarkdownBody` from `#/shared/components/markdown/body` owns these styles. Use it
directly for content that is already rendered, such as the compiled MDX of
[updates](updates.md); it does not load the Markdown parser.

The component adds no surface, padding, minimum height or vertical height cap.
Callers own those layout decisions. The editor retains its panel padding,
minimum height, vertical scrolling and editor-specific empty state.
