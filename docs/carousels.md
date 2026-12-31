# Carousels

Use [`Carousel`](../src/shared/components/carousel/index.tsx) to browse a
collection of related items. Give the carousel and every item a meaningful
label, and use stable, unique item IDs.

```tsx
import { linkOptions } from "@tanstack/react-router";

<Carousel
  label="Discover keycap sets"
  variant="multi-browse"
  itemHeight={280}
  items={[
    {
      id: "statistics",
      label: "Keycap statistics",
      ...linkOptions({ to: "/statistics/summary" }),
      content: <p>Explore statistics</p>,
    },
    {
      id: "ocean",
      label: "Ocean keycap set",
      onClick: () => openPreview("ocean"),
      content: <img src="/images/ocean.webp" alt="" />,
    },
    {
      id: "material",
      label: "Material Design guidance",
      href: "https://m3.material.io/",
      content: <p>Visit Material Design</p>,
    },
  ]}
/>;
```

`content` is presentational: use a button action (`onClick`), an internal
TanStack Router link (`...linkOptions(...)`), an external native link (`href`,
optionally with `target` and `rel`), or neither for a static item. Internal
links need a router provider. Use `linkOptions` to type-check each destination
and its route options, such as `params`, `search`, `hash` and `preload`, before
combining links for different routes in one carousel. Other items work without
a router.

Do not nest interactive controls inside the content. The label names the
whole-item action; mark decorative imagery with empty alt text. Actionable
items can be `disabled` while remaining discoverable to keyboard users.

## Layout

- `multi-browse` (the default) fits large, medium and small items into the
  viewport, resizing their masks as they move.
- `uncontained` leaves the trailing item partially visible and scrolls freely.
- `uncontained-multi-aspect` allows different item widths in the same row.
  Supply each item's width-to-height `aspectRatio` as a number from `9 / 16`
  to `16 / 9`; an omitted ratio is square.
- `hero` highlights one large item with a trailing preview; `centered-hero`
  centres it between previews.
- `full-screen` scrolls vertically by viewport-sized items, without rounded
  corners or outer padding. Its default height is `100dvh`; `itemHeight` can
  constrain it when embedded in a smaller region.

Horizontal items are 240px high by default. `itemHeight` accepts a CSS height
or a number of pixels; `itemWidth` sets the preferred large item width in
pixels, except for mixed-aspect items. The layout adapts to the available
width. Choose images and captions that remain legible when cropped or
temporarily shown as narrow previews. Text content reflows with the visible
item width, including while items move, unless its `inline-size` is
`var(--carousel-item-width)`, the item's full width; direct image, video, picture and SVG
children keep a centred crop as the mask moves. The content is an inline-size
query container, so supplementary captions can be hidden on tiny previews while the item's
accessible label remains available. The Storybook examples demonstrate this.

## Navigation and motion

Items remain in document order. Tab reaches each item and the previous/next
controls; arrow keys move between items in the appropriate direction, including
right-to-left and vertical layouts. Links keep normal browser navigation. Mouse
drag, touch and trackpad scrolling are supported. Focusing an item from the
keyboard scrolls to it straight away; pressing one scrolls to it only once it's
clicked, so it stays under the pointer until then. Controls retain focus at
either end and announce the settled item after interaction. An empty collection
shows an empty message.

After the router restores a scroll position, the carousel places its items
straight away, so a view transition returning to the page captures them where
they belong.

Keyline sizing and spring scrolling use the `CarouselLayout` engine from
`@kyralabs/m3e-elements`; the React component owns content and controls.
With reduced motion, item resizing and parallax are removed, navigation is
immediate, and press-shape transitions are disabled.

On a vertically scrolling page, offer a nearby **Show all** link or equivalent
route so users can browse the entire collection without needing to operate
the carousel. Keep interactive content and any such link outside the item
contents.
