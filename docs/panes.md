# Panes

From 905px, pages whose content scrolls beside the app bar and tabs place it in
a pane: a rounded `surface` pane over a `surface-container` page. The pane fills
the window below the tabs and scrolls on its own, so the tabs, app bar and
any filter sheet stay put. The tab divider is dropped, as the pane's edge
separates the content from the tabs. Below 905px the page scrolls as usual.
Explore, Search, My Sets, collections, Statistics, Updates, and the legal pages use one.

Wrap the page's content in [`Pane`](../src/shared/components/pane/pane.tsx), and
set `pane: true` in the route's `staticData`:

```tsx
<div className="explore-page">
  <Pane className="explore-page__content">{children}</Pane>
  <FilterSheet />
</div>
```

`Pane` renders the page's `main` element followed by the site footer, so the
footer scrolls with the content without being inside the main region. Keep a
page's landmarks beside each other: the app bar, navigation, `main`, any side
sheet's `aside`, and the footer. The footer comes before the sheet in the
document, as it does on screen, so tab order follows the layout.

With `staticData.pane`, the [layout](navigation.md) leaves out its own main
region and footer. The flag only counts once the route has loaded, so pending
and failed routes use the layout's. The root's error and loading pages use
`PaneFallback`, which adds a pane when they replace one that failed to render.
The not-found page is never in a pane: it replaces the whole page, so the
layout ignores the flag and uses its own main region and footer.

From 905px the footer is at the bottom of the pane when the content is short.
Below that, it is at the end of the page.

For pages to read rather than browse, such as Updates and the legal pages, use
[`ReadingPane`](../src/shared/components/pane/reading/index.tsx). It is only as
wide as its text. Link its stylesheet from the route.

The router resets the pane when a navigation resets scroll, and restores its
position on history navigation. A page has at most one pane. The
[global stylesheet](../src/shared/styles/index.css) loads the pane's styles, and
the page background and app bar adapt to it through `:has()`.

A standard [side sheet](side-sheets.md) that follows a pane is a pane of its
own: a rounded `surface-container-low` island that stretches to the pane's
height. Its gap from the pane grows and shrinks with its width, so closing
doesn't end with a jump. Modal sheets are unaffected.

Use filled cards for repeated content in a pane, as Explore does for keyset
cards: a card cut off by the pane's edge then reads as content to scroll to
rather than a floating surface.
