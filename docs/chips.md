# Chips

Choose a component for the
[MD3 chip type](https://m3.material.io/components/chips/overview), then use
its button, external-link, or internal-link version. All exports live in
`src/shared/components/chip`; there is no public `variant` prop.
Chips describe contextual choices or information, rather than a page's
primary action.

Only filter and input chips are supported interactive MD3 chip families. MD3
Expressive recommends extra-small buttons instead of assist or suggestion chips,
with square, outlined or elevated styling.

| Component    | Use                                           | Options                                                                               |
| ------------ | --------------------------------------------- | ------------------------------------------------------------------------------------- |
| `FilterChip` | Narrow a collection or open filtering options | Controlled `selected`, leading `icon`, `trailingIcon`, optional `elevated` or removal |
| `InputChip`  | An entered value, such as a contact           | Controlled `selected`, leading `icon` or `avatar`, optional removal                   |

Each component has `ExternalLink` and `InternalLink` prefixes:

| Button       | External anchor          | Router link              |
| ------------ | ------------------------ | ------------------------ |
| `FilterChip` | `ExternalLinkFilterChip` | `InternalLinkFilterChip` |
| `InputChip`  | `ExternalLinkInputChip`  | `InternalLinkInputChip`  |

```tsx
<FilterChip
  selected={unreadOnly}
  onClick={() => setUnreadOnly(!unreadOnly)}
>
  Unread
</FilterChip>

<InputChip
  avatar={<img src={contact.avatarUrl} alt="" width={24} height={24} />}
  onClick={() => openContact(contact)}
  onRemove={() => removeContact(contact.id)}
  removeLabel={`Remove ${contact.name}`}
>
  {contact.name}
</InputChip>

<InternalLinkFilterChip to="/">Home</InternalLinkFilterChip>
```

## Non-interactive labels

Use `DisplayChip` for information that has no action, such as a keyset's
shipping status. This is a project extension to the supported MD3 action-chip
families: it reuses their geometry and typography without pretending the label
is a disabled button.

```tsx
<DisplayChip color="green">Shipped</DisplayChip>
```

It renders a plain `span`, accepts a string label, an optional decorative
leading `icon` and a named `ExtendedColor` (blue-grey by default).
It has no extra tab stop, ripple,
selection or automatic live-region announcement. Long labels wrap instead
of hiding status information. Its label carries the meaning, so it uses the
[harmonised styled](image-palettes.md#harmonised-extended-colours) extended-colour
container and on-container roles, which follow the surrounding palette, colour
style, theme and contrast; forced colours preserve a
visible boundary. Always convey meaning through the text, not colour alone.
Pass a trailing control, such as a copy button, as `action`. Keep other
interactive content out of display chips, and use an action-chip family when
the user can act on the label itself.

`ColourChip` is a label for a colour code, non-interactive by default. Pass a text label
and an opaque lowercase `#rrggbb` hex value:

```tsx
<ColourChip hex="#f44336">Pantone 1788 C</ColourChip>
```

Its swatch shows the supplied hex; the container and text use matching
extended-colour roles, following the active theme and contrast. The component
loads the cacheable extended-colour stylesheet, and invalid hex values throw
`RangeError`. The swatch is decorative, so the text must identify the colour
without relying on its appearance.

Pass `copyable` to add a **Copy #rrggbb** button at the end of the chip, which
copies the hex and reports the outcome in a snackbar. It needs the application's
Redux provider. The button's 48px target extends above and below the chip, so
leave a row gap of at least `calc(16px - var(--md-density-px))` between wrapped
rows. Keyset details add the button to colours whose record allows it. See
[Keyset colours](data-authorization.md#keyset-colours).

## Selection and navigation

You own selection state. `selected` maps to `aria-pressed` on filter and input
buttons; omit it for a non-toggle action, including a filter that opens a menu.
Selected filters show a checkmark instead of their leading icon. Input chips
retain their avatar or icon.
Selected chip labels use emphasized label-large typography. Their shared label
uses `WillEmphasize` to reserve both font widths; see
[Selection typography](selection-typography.md) when applying this pattern to
other selection states. `WillEmphasize` owns smooth weight transitions and
switches immediately when reduced motion is requested.
Filters without a leading icon expand and shrink smoothly as the checkmark
appears or disappears, using the fast spatial spring and existing
reduced-motion tokens.

Link chips remain native anchors: Enter activates them, Space does not,
and modified clicks, context menus and new-tab navigation remain available.
Each internal-link component is `createLink` applied to its matching external
component and preserves the router's typed navigation props.
Filter/input links use `aria-current="page"` for the
selected appearance, not `selected` or `aria-pressed`; the router supplies
current-page state automatically.

`disabled` removes an action from sequential focus. `aria-disabled` keeps it
discoverable but prevents activation. Disabled links have no `href`, and both
disabled modes also block their remove actions.

## Removal and keyboard access

Pass both `onRemove` and a contextual, localized `removeLabel` for a removable
input or filter chip. The callback requests removal; you update the collection.
The label and close icon are separate sibling controls, never nested buttons
or a button inside a link. Label, icon, avatar and trailing-icon content must
not contain additional interactive elements.

Tab visits enabled actions in DOM order. Left/Right moves between adjacent
chip actions, including close controls, following LTR/RTL direction. Home/End
reaches the first/last enabled action. Put related chips directly inside the
same container to enable this navigation; separate containers form separate
sets. These shortcuts do not change selection or synthesize clicks.

Delete/Backspace on either action requests removal. When the chip contains
focus, it moves to the next enabled chip, or the previous chip's primary action,
before the callback runs. Pointer activation preserves native browser focus
behavior, including Safari's non-focusing button clicks.
You must provide a fallback focus target when removing the final chip, and
handle focus for removals initiated outside these controls. Canceling the
primary action's `onKeyDown` event also cancels chip shortcuts.

Pass `aria-expanded` to a filter chip for a decorative dropdown indicator:
it points down when collapsed and up when expanded. This also applies to filter
links. The indicator rotates smoothly between states unless reduced motion is
preferred. An explicit `trailingIcon` overrides the automatic indicator. With
native `popoverTarget` or your menu's trigger props, keep `aria-expanded` in
sync with the open state. The indicator activates the same primary action,
rather than creating another button. A removable filter with `aria-expanded`
shows both the indicator and its separate remove action.
The [Menu story](../src/shared/components/chip/filter.stories.tsx) composes
[Menu](menus.md) with a filter-chip trigger, applies maximum-price commands,
and announces the resulting filter. The trigger omits `selected` because it
opens a menu rather than toggling the filter directly.

## Geometry, density and styling

The default container is 32px high with the small (8px) corner token,
label-large typography **and matching letter spacing**, 18px icons, and
24px input avatars. Leading/trailing icons have 8px outer padding
and 8px label gaps; avatars have 4px start padding. Label-only filter chips
have 16px horizontal padding; input labels have 12px.
Long labels truncate while keeping the close action visible.

Expressive filter and input chips use medium (12px) corners when unselected
and full corners when selected. Input chips with avatars are fully rounded in
both states. All of them change to small (8px) corners while pressed. Display
chips keep the small (8px) corner.
Flat outlines use `outline-variant`, selected containers use
`secondary-container`, and elevated containers use `surface-container-low`.
Unselected filter icons use `on-surface-variant`. Selected filter checkmarks use
`on-secondary-container`; selected input icons keep their primary colour.
Elevation, focus, disabled colors and state layers follow the
[MD3 chip specification](https://m3.material.io/components/chips/specs).
Shadows use the shared [elevation tokens](elevation.md).
The project's global squircle treatment applies to chip surfaces and image
avatars, including the shared [Avatar](avatars.md). Chip avatars use the
extra-small (4px) corner token to nest within the chip's 8px corners; standalone
avatars keep their full radius. At other densities the vertical inset changes,
so the curves are an optical approximation rather than an exact offset.
State transitions use the existing effects spring tokens and reduced-motion
behavior. Ripples and explicit tooltips reuse the shared implementations.
Corner changes use the spatial spring and resolve immediately for reduced-motion
preferences.

The explicit [density preference](density.md) changes height in 4px steps,
with a 24px minimum, without scaling typography, icons or avatars.
Invisible pseudo-elements preserve at least 48x48px targets without reserving
layout space. A close target grows toward the outside end of the chip, not
over its primary label. Leave at least 24px clear after a removable chip,
and enough vertical room for 48px targets; the stories use 32px horizontal
and 24px vertical gaps. Avoid clipping ancestors and overlapping targets.

Native props, `className`, `style`, `id` and `ref` apply to the primary button
or anchor, not its structural surface wrapper. Component CSS is loaded through
the shared stylesheet; do not import it from application JavaScript.

The two interactive families own their prop contracts and type-specific behavior.
They share private native-button/anchor rendering, surface geometry, ripple,
keyboard navigation, and removal/focus helpers rather than duplicating
those interactions.
