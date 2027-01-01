# Cards

`Card` is an MD3 article surface for content about a single subject.
It defaults to `variant="filled"`; `"elevated"` and `"outlined"` are also available.
The container isn't focusable or clickable by default.

```tsx
import { Button } from "#/shared/components/buttons/button";
import { Card } from "#/shared/components/card";

<Card variant="outlined" aria-labelledby="plan-title">
  <h2 id="plan-title">Weekend plan</h2>
  <p>A walk by the river.</p>
  <footer>
    <Button onClick={savePlan}>Save plan</Button>
  </footer>
</Card>;
```

Use native content directly: optional media first, then a heading or header,
supporting content, and a footer for actions. Only group content when it needs
multiple elements. Choose the heading level for the surrounding page.
The default heading styling uses title-large; body text uses body-medium.
Every font token is paired with its letter-spacing token.

## Whole-card actions

Use exactly one primary action inside the heading to make the entire card its
hit area. The article and heading retain their semantics, while only the action's
text names the native button or link.

```tsx
import {
  Card,
  CardAction,
  ExternalLinkCardAction,
  InternalLinkCardAction,
} from "#/shared/components/card";

<Card>
  <h2>
    <CardAction onClick={openPlan}>Open weekend plan</CardAction>
  </h2>
  <p>A walk by the river.</p>
</Card>;

<Card variant="elevated">
  <h2>
    <InternalLinkCardAction to="/">Open calendar</InternalLinkCardAction>
  </h2>
  <p>Review upcoming events.</p>
</Card>;

<Card variant="outlined">
  <h2>
    <ExternalLinkCardAction href="https://m3.material.io/components/cards/overview">
      Material Design cards
    </ExternalLinkCardAction>
  </h2>
  <p>Read the official guidance.</p>
</Card>;
```

Following MD3 accessibility guidance, don't combine a whole-card action with
independent buttons, links, or form controls. Don't nest controls inside a primary
action or attach click/key handlers to the article to simulate a button.

The primary action's pseudo-element stretches to the card. Keep its intervening
heading/content wrappers unpositioned so they don't become a different containing
block. The existing ripple fills the card, and keyboard focus outlines the article
without clipping. Native Enter/Space behavior is preserved: buttons accept both;
links navigate with Enter. `CardAction` defaults to `type="button"`.

All action variants forward native attributes and refs. Internal links retain
TanStack Router's typed navigation. `disabled` removes the action from keyboard
navigation; `aria-disabled` blocks activation but remains keyboard-discoverable.
Disabled links omit their destination and block auxiliary activation too.
Disabling a primary action updates the surface appearance; disabling an ordinary
button inside a content card does not disable the whole card.

A primary action with a non-false `aria-current` marks the whole card as the
current item, such as the open item of a list-detail view. The card uses the
secondary container and on-secondary-container content without an outline, and
the heading switches to emphasized title-large. Typed internal links set
`aria-current="page"` when they match the current location; set it yourself on
external links and buttons. Wrap a text label in `WillEmphasize` inside the
action, so it reserves both widths and animates the weight change:

```tsx
<Card>
  <h2>
    <InternalLinkCardAction to="/manage/keysets/edit/$id" params={{ id }}>
      <WillEmphasize>{name}</WillEmphasize>
    </InternalLinkCardAction>
  </h2>
  <p>{summary}</p>
</Card>
```

## Primary region with separate actions

For a card with a large primary target and independent footer controls, wrap the
primary content in `CardPrimary` and place exactly one card action in its heading.
The primary hit area, ripple, hover feedback, and focus indicator are confined to
that region, spanning its full width up to the footer divider with square lower
corners and no inactive gap. The footer remains a separate, non-actionable part
of the article.

```tsx
import { Button } from "#/shared/components/buttons/button";
import { Card, CardAction, CardPrimary } from "#/shared/components/card";

<Card>
  <CardPrimary>
    <img src="/peach.svg" alt="" />
    <h2>
      <CardAction onClick={openPlan}>Weekend plan</CardAction>
    </h2>
    <p>A walk by the river.</p>
  </CardPrimary>
  <footer>
    <Button onClick={savePlan}>Save plan</Button>
  </footer>
</Card>;
```

`CardPrimary` must be the first child of the card. Keep independent controls outside
the primary region, and keep
the heading and other wrappers inside it unpositioned so the primary action can
stretch to the region. All three card action variants work here. A disabled primary
action leaves the footer controls enabled.

MD3 describes non-actionable cards containing actions and cautions against
stacking actions on an actionable card. This bounded-region composition is a
project adaptation of that principle, not a separately specified MD3 variant:
the card itself is not a single action, and its actions have distinct hit areas.

## Appearance and state

Cards use medium (12px) corners with the project-wide squircle treatment, 16px padding,
on-surface content, and on-surface-variant supporting text. Direct leading images,
pictures, videos, and SVGs bleed to the container edges and clip to its shape.
Images keep their intrinsic ratio; set `aspect-ratio` and `object-fit: cover`
on media when a particular crop is needed. Informative media needs alternative text.

| Variant  | Container                        | Rest / focus / pressed / disabled | Hover   | Dragged |
| -------- | -------------------------------- | --------------------------------- | ------- | ------- |
| Elevated | surface-container-low            | Level 1                           | Level 2 | Level 4 |
| Filled   | surface-container-highest        | Level 0                           | Level 1 | Level 3 |
| Outlined | surface with 1px outline-variant | Level 0                           | Level 1 | Level 3 |

Hover, focus, and press feedback only applies to primary actions, not static
content cards. Disabled elevated cards use surface; disabled filled cards blend
38% surface-container-highest over their container. Compose calls that colour
surface-variant, which our palettes [leave out](image-palettes.md#omitted-roles). Disabled text
uses 38% on-surface. Outlined cards strengthen their outline on keyboard focus. Borders
are inset overlays, so variants and state changes don't shift content.
Effects spring tokens animate color, outline, and state-layer changes, and the
[elevation timing](elevation.md) animates shadows,
including disabling/re-enabling. Reduced motion uses the ripple's existing
non-expanding feedback; forced colors preserve boundaries and focus indicators.

`dragged` is a controlled visual state, not gesture handling or reordering.
The caller must supply accessible drag behavior and equivalent keyboard and
single-pointer actions when implementing those interactions.

Styles load through the shared stylesheet. Storybook's **Components / Card**
includes all variants, media, independent actions, bounded and whole-card button/link actions,
disabled states, and dragged appearance.

## Keyset cards

`KeysetCard` from `#/routes/(keysets)/-components/keyset-card` composes the shared card
surface for Explore, Search and My Sets. It accepts a `keyset` with `profile`,
`colorway`, `thumbnail`, `details`, and group-buy dates and precision, including a complete
`Keyset` from `src/shared/lib/keysets/index.ts`. Its required `designers` array contains
at least one designer name as a string. It does not fetch catalogue data or own
navigation and collection membership.

The card links to the keyset's internal detail page. Every card has a separate
footer: editors and admins get an **Edit** link to `/manage/keysets/edit/$id`,
and everyone else gets a **Share** button in the same style, which reads
**Copy link** where the browser cannot share natively. A tonal icon link then
opens the keyset's external page in a new tab. The primary link is bounded to
the content above the footer. Footer controls include the set name in their
accessible labels, such as **Edit KAT Lich**, **Share KAT Lich**, **Copy link
to KAT Lich** and **Open page for KAT Lich**. Shared links point to the
keyset's canonical detail URL (`keysetShareUrl`).

The detail heading contains the same **Open page** link. It does not participate
in the shared-element transition between catalogue results and details; only
the media, designer, name and period are paired. Search's
[recent keysets](catalogue-results.md#recent-keysets) pair only the media and name. Their transitions respect the
card's `transitionEnabled` setting and the grid's selected-occurrence handling
for duplicated cards. Back and Forward retain the same pairing. Reduced motion
disables animation, and unsupported browsers navigate normally.

Detail media uses a 16:9 `Slanted` mask, fitted to the media box without the
preset's square-viewBox padding. It hides only the corners and thin slivers at the
sides, keeping 91% of the thumbnail visible. Low-resolution sources can still
appear soft on high-density screens.

Use `keysetsQuery(supabase)` for catalogue reads and
`searchKeysetsQuery(supabase, searchTerm)` for ranked search. Both select the
status-aware keyset with its designers through the `designs` relationship in
one Data API request. PostgREST's to-many spread
(`...designers(designers:username)`) returns the names as a flat string array.
Designer membership is required by the database at the transaction boundary.
To-many spreads require PostgREST 13 or later. The application `Database` type
in `types/supabase.ts` supplies that minimum version for SDK inference because
the current generated schema omits it; keep client types on that wrapper and
leave `types/supabase.gen.ts` generated.
`Keyset` is inferred from the catalogue query with Supabase's `QueryData`,
rather than maintaining a separate relationship type. Apply filters, limits and
abort signals to these builders; do not replace their select with one that omits
designers.

The Search page preloads the top 24 ranked matches through its route loader on
initial navigation, then renders them as cards in a responsive grid. Each card
stacks its media, designer, name and period from the top, sized to its own
content; cards in a row share a height, so their actions line up along the
bottom. The loader supplies each
distinct stored seed's palette stylesheet to the route head, alongside the
results layout stylesheet. On subsequent query or sort changes, the previous
results stay visible until the new results are ready, with compact progress in
the search input; new cards load their own palette stylesheets. Blank searches show
[recent keysets](catalogue-results.md#recent-keysets) instead. The query cache keeps results for each search separate;
initial errors offer a retry, and failed background refreshes leave the last
loaded cards visible with a snackbar.
List views expose the same share, role-gated edit and open-page controls as
trailing actions. The results grid reserves a shared footer row for every card.
Favourites and hidden sets are saved, and sets added to collections, from the keyset
detail page.

The `(keysets)` route group contains Explore and Search without adding a URL
segment. My Sets lives separately under the `_signed-in` layout.
Search and My Sets share `KeysetGrid` for grouping, card rendering and
transitions; each page owns its data and result feedback. The shared feature
components live in `-components`, which is excluded from route generation.
Cards have 8px gaps, group titles sit 8px above their cards, and subsequent
groups have 16px separation. Grouping can follow sorting or be overridden;
see [Sorting controls](sorting.md#independent-grouping).
When repeating a card, enable detail transitions on only one occurrence at a time
with `transitionEnabled`. `KeysetGrid` defaults to the first occurrence and supplies
a stable `transitionOccurrence` identity to each card's link. The router selects
the activated copy before capturing a detail transition; its origin is kept in
the detail entry's history state, so Back, Forward and detail reloads preserve it.
If that occurrence no longer exists, the grid falls back to the first copy.
Whole-card sorting and tab transitions independently remain on the first occurrence.

```tsx
import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";

<KeysetCard keyset={keyset} />;
```

Keyset cards are always elevated and do not expose a `variant` prop.
The heading defaults to `h2`; set `headingLevel` to match the surrounding hierarchy.
Its native internal link uses `/keysets/$id/{-$displayName}`, with the ID as the
lookup key and the current name as a descriptive segment. `CardPrimary` bounds
the internal navigation target above the footer. Action composition belongs to
the card or row, not to a caller-provided renderer. There is no `onOpen`
callback.

Thumbnail media is lazy-loaded by default. `KeysetGrid` and `KeysetList` set
`thumbnailLoading` from each result's position: the first two load eagerly with
`fetchpriority="high"`, as one is usually the page's largest paint; the next six
load eagerly at normal priority; the rest stay lazy. In stacked cards, it has a fixed 16:9 crop;
it and its placeholder use the card's corner radius. Missing or failed images show only a
`broken_image` symbol, labelled for assistive technology, without hiding the
title or actions. If only the square thumbnail fails, the card shows the 16:9 one.
Single-column results between 240px and 387px wide show the keyset's
[square thumbnail](image-palettes.md#square-thumbnails) at the leading edge,
clipped to the `Cookie6Sided` Material shape without the preset's padding, which
shows more of the thumbnail. A `<picture>` chooses between the
two thumbnails so that only one is downloaded. Images can't query their
container, so it uses the window widths at which result cards have this layout;
elsewhere, `object-fit: cover` crops whichever image was chosen. Its square bounds sit 8px
from the main region's leading edge, centred vertically beside the designer, name and date.
Each card owns a unique SVG clip ID, including repeated keysets in different groups.
The image stays strictly square: it fills the main region's height, less 8px at the
top and bottom, when the text fits, while the region grows around it when longer text needs more space.
When present, the action footer remains a separate full-width region below.
Wider result containers use a grid of stacked cards in which each card spans
two MD3 layout columns: two cards from 388px (four layout columns), four from
704px (eight) and six from 1120px (twelve). 388px is the point at which two 190px
columns and their 8px gap fit; the wider steps keep cards at least 170px wide.
The results grid's wrapper supplies the `keyset-cards` size container, as a grid
cannot query its own width to choose its columns; standalone previews
supply the same container around a card. Do not put size containment on the card
itself: that clips its content. Horizontal primary regions use their own
content rows.
The heading keeps the profile and colourway together in headline-small typography.
Designer names use title-medium subhead typography in on-surface colour.
The group-buy period uses body-medium supporting text in on-surface-variant;
launch dates respect their stored precision. When both group-buy dates are
missing, the card and detail page show the interest-check date as
“IC posted” instead, using the same transition between the two views.
Status and shipping information are not shown on `KeysetCard`; use the reusable
`DisplayChip` component in views that need those indicators.
The shared surface owns colours, focus, ripple and reduced-motion behaviour.
An optional `keyset.seed_color` applies the stored thumbnail palette without
decoding the image again. Otherwise, once the thumbnail has loaded,
the shared `useImagePaletteSeed` helper extracts a seed from a 128px copy.
The card links the cacheable `/palettes/v4/<style>/<hex>.css` stylesheet and scopes it
with `data-palette`, following theme and contrast without client-side palette
generation.
Without a stored seed, missing, undecodable, CORS-blocked or neutral images
leave the inherited theme in place; extraction failures are logged.
Changing the thumbnail discards pending results for the old URL.
Callers must update or clear `seed_color`
when changing its thumbnail.
Storybook's **Features / Keyset Card** offers the shared `katLich` and `wsMizu`
fixtures and covers designer and period details, image failure, long names and
independent actions. Their thumbnails are local copies so examples do not
depend on Firebase availability.

## References

- [Official MD3 specs](https://m3.material.io/components/cards/specs),
  [guidelines](https://m3.material.io/components/cards/guidelines), and
  [accessibility](https://m3.material.io/components/cards/accessibility).
- [AndroidX card tokens](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens):
  ElevatedCardTokens, FilledCardTokens, and OutlinedCardTokens.
- [Kyra Labs card reference](https://m3e.kyralabs.dev/components/card/) informed
  the native primary-action pattern. We use MD3 token hover elevation for outlined
  cards rather than Compose's no-elevation override, existing project springs
  rather than its tweens, and preserve the project's squircle corners.
