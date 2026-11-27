# Cards

`Card` is an MD3 article surface for content about a single subject.
It defaults to `variant="filled"`; `"elevated"`, `"outlined"`, and the custom
`"tonal"` variant are also available.
The container isn't focusable or clickable by default.

```tsx
import { Button } from "#/shared/components/button";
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

## Primary region with separate actions

For a card with a large primary target and independent footer controls, wrap the
primary content in `CardPrimary` and place exactly one card action in its heading.
The primary hit area, ripple, hover feedback, and focus indicator are confined to
that region; the footer remains a separate, non-actionable part of the article.

```tsx
import { Button } from "#/shared/components/button";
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

Cards use medium (12px) corners with the project-wide bevel, 16px padding,
on-surface content, and on-surface-variant supporting text. Direct leading images,
pictures, videos, and SVGs bleed to the container edges and clip to its shape.
Images keep their intrinsic ratio; set `aspect-ratio` and `object-fit: cover`
on media when a particular crop is needed. Informative media needs alternative text.

| Variant  | Container                        | Rest / focus / pressed / disabled | Hover   | Dragged |
| -------- | -------------------------------- | --------------------------------- | ------- | ------- |
| Elevated | surface-container-low            | Level 1                           | Level 2 | Level 4 |
| Filled   | surface-container-highest        | Level 0                           | Level 1 | Level 3 |
| Outlined | surface with 1px outline-variant | Level 0                           | Level 1 | Level 3 |
| Tonal    | primary-container                | Level 0                           | Level 1 | Level 3 |

`variant="tonal"` is a project customization, not a standard MD3 card variant.
It uses primary-container with on-primary-container for headings and body text,
retaining the filled card's elevation behavior. Its neutral on-surface state
layers and ripple preserve text contrast as accent-container tones change.
It adapts to the current light/dark and contrast theme; it doesn't extract thumbnail colors
or imply selection. Disabled tonal cards return to surface-container-highest
with the standard disabled on-surface text.
Use contained buttons for independent actions; text-only controls using unrelated
accent roles aren't guaranteed to contrast with a tonal card's background.

```tsx
<Card variant="tonal">
  <h2>Weekend plan</h2>
  <p>A little more color, using the current theme's primary palette.</p>
</Card>
```

Hover, focus, and press feedback only applies to primary actions, not static
content cards. Disabled elevated cards use surface; disabled filled cards blend
38% surface-variant over their container, matching the card token. Disabled text
uses 38% on-surface. Outlined cards strengthen their outline on keyboard focus. Borders
are inset overlays, so variants and state changes don't shift content.
Effects spring tokens animate shadow, color, outline, and state-layer changes,
including disabling/re-enabling. Reduced motion uses the ripple's existing
non-expanding feedback; forced colors preserve boundaries and focus indicators.

`dragged` is a controlled visual state, not gesture handling or reordering.
The caller must supply accessible drag behavior and equivalent keyboard and
single-pointer actions when implementing those interactions.

Styles load through the shared stylesheet. Storybook's **Components / Card**
includes all variants, media, independent actions, bounded and whole-card button/link actions,
disabled states, and dragged appearance.

## References

- [Official MD3 specs](https://m3.material.io/components/cards/specs),
  [guidelines](https://m3.material.io/components/cards/guidelines), and
  [accessibility](https://m3.material.io/components/cards/accessibility).
- [AndroidX card tokens](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens):
  ElevatedCardTokens, FilledCardTokens, and OutlinedCardTokens.
- [Kyra Labs card reference](https://m3e.kyralabs.dev/components/card/) informed
  the native primary-action pattern. We use MD3 token hover elevation for outlined
  cards rather than Compose's no-elevation override, existing project springs
  rather than its tweens, and preserve the project's beveled corners.
