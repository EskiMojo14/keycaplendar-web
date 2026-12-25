# Updates

The public Updates page at `/updates` lists news posts, newest first, and each
post has its own page at `/updates/<slug>`. Posts are MDX files in the
repository, so publishing one means merging it and deploying. The list and each
post sit in a [pane](panes.md) that is only as wide as its content and padding.

## Write a post

Add `src/routes/updates/-content/<slug>.mdx`. The file name becomes the URL, so
use lower case with hyphens, and don't rename it once it's published.

```mdx
---
title: Sort and group your sets
summary: Put the sets you care about first in Explore, Search, and My Sets.
date: 2026-09-18
author:
  avatar: https://avatars.githubusercontent.com/u/18308300?s=72
  username: eskimojo
image:
  icon: sort
  shape: Puffy
  colour: tertiary
---

Open **Sort and filter** to choose an order.

## Grouping

Groups follow the sort order by default.
```

Every field is required, apart from an icon's `shape` and `colour`:

- `title` is the page's `h1` and document title. Start the body's own headings
  at `h2`.
- `summary` appears in the list and as the page description when shared. Keep it
  to one concise sentence, of 80 characters or fewer.
- `date` is an ISO date. Posts sort by it, then by slug.
- `author` is who wrote the post. Their `username` appears beside the date in the
  list, and with their `avatar` above the title on the post's page. `avatar` is an
  image URL, shown at 24px; add `?s=72` to a GitHub avatar's URL to keep it small.
- `image` appears beside the post in the list, and above its body. Set either an
  icon or a picture, not both.

For an icon, set:

- `icon`, the [Material Symbols](https://fonts.google.com/icons) name. Builds add
  it to the icon font automatically. Copy the name exactly, as they check only
  its format and one unknown name can stop every icon from loading.
- `shape`, the backdrop behind it on the post's page: any of the
  [Material shape presets](../src/shared/styles/shape.mdx), or `Cookie9Sided` by
  default.
- `colour`, that backdrop's colour. `primary`, `secondary`, `tertiary`, and
  `error` use the container colour, which follows the light or dark theme. Add
  `-fixed` or `-fixed-dim` to any but `error` for one that's the same in both. It
  is `secondary` by default.

For a picture, set:

```yaml
image:
  url: /peach.svg
  alt: A peach with two green leaves
```

- `url`, an `https` URL or the path of a file in `public`. The post's page shows
  the whole picture, up to 320px tall, and the list crops it to a square.
- `alt`, what the picture shows.

An invalid field or file name fails the build. Follow
[Production copy](production-copy.md). GitHub Flavored Markdown is supported;
syntax highlighting is not.

## Metadata

[Content Collections](https://www.content-collections.dev/) reads only each
file's frontmatter, validated by the Valibot schema in
`config/content-collections.ts`. It writes a typed `allUpdates` list to
`config/.content-collections`, which Git ignores. The Vite plugin regenerates it
during development and builds. Installing dependencies also generates it, so
type checking works before the first build; run `vp run content:generate` to do
so by hand.

Import `content-collections` only in server functions, such as those in
`src/routes/updates/-query.ts`. The list holds every post's metadata, so using
it in browser code would make bundles grow with each post. The queries never go
stale, because posts only change with a deploy.

## Unseen posts

The app bar's Updates link has a badge counting the posts newer than the last
one the visitor saw. Visitors who haven't seen any get a dot instead, as a count
of every post would tell them nothing. `src/routes/updates/-seen.ts` keeps the
last seen post's date in the `keycaplendar-seen-updates` cookie for a year,
whether or not the visitor is signed in, so the badge clears once per device.

- Opening the list marks every post as seen. Opening a post marks it, and any
  older ones, as seen.
- Posts are compared by date only. A second post on a date the visitor has
  already seen doesn't bring the badge back.
- The root loader reads the cookie through a server function, so the first
  render has the right badge. The cookie is therefore part of the
  [CDN cache key](server-responses.md#document-caching).
- If the count can't load, the badge is left out until the next full page load,
  rather than failing the page.

## Post bodies

`@mdx-js/rollup` compiles the bodies. `getUpdateContent` in
`src/routes/updates/-content.ts` gives each post its own chunk, which the
route's loader preloads so the server renders the whole post. The loader imports
that module dynamically because loaders are part of
[every page's initial load](initial-load.md).

A tab opened before a deploy can list a post that its bundles don't have. When a
body is missing, the loader opens the post as a new document, which brings the
current bundles with it. `src/routes/updates/-outdated.ts` tries this once per
post, so a body that is still missing shows the error page instead of reloading
forever.

React Compiler processes only JavaScript and TypeScript files, so it leaves MDX
alone. Components that a post imports are compiled as usual.

`MarkdownBody` supplies the typography, as it does for
[Markdown previews](markdown-preview.md).

Storybook compiles MDX as documentation, so `.storybook/main.ts` looks for it
only in `src/shared`, and the application's MDX plugin handles only posts.
