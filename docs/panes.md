# Panes

From 905px, pages whose content scrolls beside the app bar and tabs place it in
a pane: a rounded `surface` pane over a `surface-container` page. The pane fills
the window below the tabs and scrolls on its own, so the tabs, app bar and
any filter sheet stay put. The tab divider is dropped, as the pane's edge
separates the content from the tabs. Below 905px the page scrolls as usual.
Explore, Search, My Sets, Statistics, Updates, and the legal pages use one.

Give the scrolling element the `pane` class and set its
`data-scroll-restoration-id` to `paneScrollId` from
[`#/shared/components/pane`](../src/shared/components/pane/index.ts):

```tsx
<div className="explore-page__content pane" data-scroll-restoration-id={paneScrollId}>
  {children}
  <PaneFooter />
</div>
```

End the pane with
[`PaneFooter`](../src/shared/components/pane/footer.tsx). From 905px the site
footer is the last thing in the pane, pushed to its bottom when the content is
short, and the layout's own footer is hidden. Below 905px the pane footer is
hidden and the layout's footer shows instead. When `TabPanels` is the pane, pass
the footer as its `footer` prop, so it spans the pane rather than the route
panel's inset content.

For pages to read rather than browse, such as Updates and the legal pages, use
[`ReadingPane`](../src/shared/components/pane/reading/index.tsx). It is only as
wide as its text, and includes the footer and scroll restoration. Link its
stylesheet from the route.

The router resets the pane when a navigation resets scroll, and restores its
position on history navigation. A page has at most one pane. The
[global stylesheet](../src/shared/styles/index.css) loads the pane's styles, and
the pane's parent and the navigation rail's main area adapt to it through `:has()`.

A standard [side sheet](side-sheets.md) that follows a pane is a pane of its
own: a rounded `surface-container-low` island that stretches to the pane's
height. Its gap from the pane grows and shrinks with its width, so closing
doesn't end with a jump. Modal sheets are unaffected.

Use filled cards for repeated content in a pane, as Explore does for keyset
cards: a card cut off by the pane's edge then reads as content to scroll to
rather than a floating surface.
