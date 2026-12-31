# Empty states

`EmptyState` presents an empty collection, no-results message, or unavailable
view. It follows the supplied centered Material layouts while using our theme
and typography tokens. It has no background of its own.

```tsx
import { materialShape } from "@kyralabs/m3e-shapes";

import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Puffy");

<EmptyState
  icon={<MdSymbol>redeem</MdSymbol>}
  backdrop={backdrop}
  title="Wishlist is empty"
  supporting="Add items to keep track of your favourites."
  action={
    <Button color="outlined" onClick={openCatalog}>
      Get started
    </Button>
  }
/>;
```

`icon` and `title` are required React-node slots. `supporting` and `action` are
optional; omitted or null slots do not reserve space. Titles accept inline
content, supporting content can include paragraphs, and actions remain ordinary
buttons or links with their own behavior. Use typed `InternalLinkButton` for
application navigation.

The icon occupies 48px by default and is decorative, hidden from assistive technology
because the title conveys the state. Use `MdSymbol`, an SVG, or an image; do not
put controls or essential information in this slot.
For larger illustrations, set `--md-comp-empty-state-icon-size` to a unitless pixel size
(for example, `176`). The slot and Material Symbols scale together, while images
and SVGs fit the slot. The root not-found page uses this for its 404 artwork, and the
root error page for a 72px symbol. Both use medium action buttons, because the
action is the only one on the page.

Always give a symbol a backdrop shape. Pass a Material polygon as `backdrop`
to place the decorative shape behind it. Do not use a backdrop for a custom
illustration, such as the 404 artwork or `empty.webp`.

`src/shared/assets/empty.webp` is rendered from `public/empty.svg`, which is over
240 kB because of its embedded images. Import the WebP, and run
`vp run generate-artwork` after changing the SVG.

The backdrop is twice the icon size, with a 12px gap before the title. `backdropColor`
defaults to `secondary-container` and accepts primary, secondary, or tertiary
colors, including their `-container`, `-fixed`, and `-fixed-dim` variants. The
`error` and `error-container` colors are also available. The icon uses the
matching on-color token. In forced-colors mode the shape is hidden so the icon
remains clear. For example:

```tsx
import { materialShape } from "@kyralabs/m3e-shapes";

const backdrop = materialShape("Puffy");

<EmptyState
  icon={<MdSymbol>account_circle</MdSymbol>}
  backdrop={backdrop}
  backdropColor="secondary-fixed"
  title="Sign in"
/>;
```

The title is an `h2` by default. Set `headingLevel` from 1 to 6 to fit the document
outline; do not pass another heading inside the title slot. Native div props,
including `ref`, `className`, and `style`, apply to the root.

Content grows naturally rather than using a fixed height. Supporting text is
limited to 32ch, wraps in narrow containers, and sits 32px below the icon/title
group, with 16px before the action. Title-large and body-medium font tokens always
include their matching letter spacing. Theme colors inherit light, dark, and
contrast settings.

Page-level empty states are centred horizontally and vertically within the
available main content area, excluding the app bar, route tabs, footer and
navigation. The navigation layout and tab panels provide this alignment for
direct empty-state children, including root error and not-found wrappers.
Content still grows and scrolls on short screens or with enlarged text; embedded
empty states keep their natural height.

Render this only after deciding that the view is empty or unavailable, not in
place of a loading indicator. The component does not fetch data, move focus,
announce itself as a live region, or animate its entrance. Handle any asynchronous
status announcements in the owning view.
