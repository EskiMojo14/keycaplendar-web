# Chips

Choose a component for the
[MD3 chip type](https://m3.material.io/components/chips/overview), then use
its button, external-link, or internal-link version. All exports live in
`src/shared/components/chip`; there is no public `variant` prop.
Chips describe contextual choices or information, rather than a page's
primary action.

| Component        | Use                                           | Options                                                                               |
| ---------------- | --------------------------------------------- | ------------------------------------------------------------------------------------- |
| `AssistChip`     | A contextual action, such as adding an event  | Leading `icon`, optional `elevated`                                                   |
| `FilterChip`     | Narrow a collection or open filtering options | Controlled `selected`, leading `icon`, `trailingIcon`, optional `elevated` or removal |
| `InputChip`      | An entered value, such as a contact           | Controlled `selected`, leading `icon` or `avatar`, optional removal                   |
| `SuggestionChip` | A suggested response or next step             | Leading `icon`, optional `elevated`                                                   |

Each component has `ExternalLink` and `InternalLink` prefixes:

| Button           | External anchor              | Router link                  |
| ---------------- | ---------------------------- | ---------------------------- |
| `AssistChip`     | `ExternalLinkAssistChip`     | `InternalLinkAssistChip`     |
| `FilterChip`     | `ExternalLinkFilterChip`     | `InternalLinkFilterChip`     |
| `InputChip`      | `ExternalLinkInputChip`      | `InternalLinkInputChip`      |
| `SuggestionChip` | `ExternalLinkSuggestionChip` | `InternalLinkSuggestionChip` |

```tsx
<AssistChip icon={<MdSymbol>event</MdSymbol>}>Add to calendar</AssistChip>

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

<ExternalLinkSuggestionChip href="https://example.com">Related guide</ExternalLinkSuggestionChip>
<InternalLinkFilterChip to="/">Home</InternalLinkFilterChip>
```

## Non-interactive status labels

Use `StatusChip` for information that has no action, such as a keyset's
shipping status. This is a project extension to the four MD3 action-chip
families: it reuses their geometry and typography without pretending the
label is a disabled button.

```tsx
<StatusChip color="green">Shipped</StatusChip>
```

It renders a plain `span`, accepts a string label, an optional decorative
leading `icon` and a named `ExtendedColor` (blue-grey by default).
It has no extra tab stop, ripple,
selection or automatic live-region announcement. Long labels wrap instead
of hiding status information. The global extended-colour container and
on-container roles follow theme and contrast; forced colours preserve a
visible boundary. Always convey meaning through the text, not colour alone.
Keep interactive content out of status labels and use an action-chip family
when the user can act on the label.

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
and 8px label gaps; avatars have 4px start padding. Label-only assist, filter
and suggestion chips have 16px horizontal padding; input labels have 12px.
Long labels truncate while keeping the close action visible.

Flat outlines use `outline-variant`, selected containers use
`secondary-container`, and elevated containers use `surface-container-low`.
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

## Migrating from the variant API

If you used `Chip`, `ExternalLinkChip`, or `InternalLinkChip`, replace the
import and JSX name with the matching component and remove `variant`:

| Previous button usage                 | Replacement        |
| ------------------------------------- | ------------------ |
| `<Chip>` or `<Chip variant="assist">` | `<AssistChip>`     |
| `<Chip variant="filter">`             | `<FilterChip>`     |
| `<Chip variant="input">`              | `<InputChip>`      |
| `<Chip variant="suggestion">`         | `<SuggestionChip>` |

Use the same mapping with an `ExternalLink` or `InternalLink` prefix for
navigation. For example, `<InternalLinkChip variant="filter" to="/">`
becomes `<InternalLinkFilterChip to="/">`.

Replace `ChipProps` and `ExternalLinkChipProps` with the corresponding
component-specific types, such as `InputChipProps` or
`ExternalLinkFilterChipProps`. `ChipVariant` is no longer exported.
Selection, removal, native props, tooltips, and styling behave as before;
each component now exposes only the options its MD3 type supports.

The four families own their prop contracts and type-specific behavior.
They share private native-button/anchor rendering, surface geometry, ripple,
keyboard navigation, and removal/focus helpers rather than duplicating
those interactions.
