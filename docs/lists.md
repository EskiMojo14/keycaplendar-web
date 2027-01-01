# Expressive lists

`List` supports Material's standard and segmented styles, defaulting to
segmented. Use `ListItem` for
static rows and `ListItemAction`, `ExternalLinkListItemAction`, or
`InternalLinkListItemAction` for a native primary button or link. Enable
`keyboardNavigation` for action lists: Tab enters the list and arrow keys move
between enabled primary and independent controls, wrapping at either end.
Home and End move to the first and last control. Text fields, selects, and radio
buttons retain their native arrow-key behavior. A radio group takes one list
tab stop and receives focus at the checked option when there is one.

```tsx
<List variant="segmented" keyboardNavigation aria-label="Settings">
  <ListItem
    leading={<MdSymbol>wifi</MdSymbol>}
    supporting="Home network"
    trailing={<IconButton tooltip="Wi-Fi details" icon={<MdSymbol>info</MdSymbol>} />}
  >
    <ListItemAction onClick={openWifi}>Wi-Fi</ListItemAction>
  </ListItem>
</List>
```

For navigation, put an `ExternalLinkListItemAction href="..."` or typed
`InternalLinkListItemAction to="..."` in the headline instead of a button.
These are real links, including normal Enter, context-menu, and open-in-new-tab
behavior.

A row whose action has a non-false `aria-current` looks selected: the
secondary container, large corners and emphasized headline typography of a
selected option. Use it for the open item of a list-detail view. Typed internal
links set `aria-current="page"` when they match the current location, so use
router `activeOptions`, such as `exact` and `includeSearch`, to control
matching. Set `aria-current` yourself on external links or buttons. This is navigation state, not selection: do not use it in place of a
selection list.

## Draggable lists

`DraggableList` renders an ordered collection with a drag handle and delegates
mouse, touch, keyboard, and screen-reader drag interactions to dnd-kit.
Supply stable, unique keys, a text label for each item, and an `onMove(from,
to)` callback that updates the caller-owned order. The render function supplies
the rest of each row. Provide a non-dragging pointer alternative to reordering
where the order matters, such as a position control in an edit dialog.

The dragged item uses the tertiary container and elevation tokens, with a
subtle placeholder marking its destination. Rows slide to their new places with
the default spatial spring after any change of order, including moves and
removals made outside a drag, unless reduced motion is preferred. Rows are
matched by key, so a key must stay with its item when the order changes. The
dragged row uses the same spring when moved by keyboard, but settles with
the fast spatial spring when dropped, because another row can't be picked up
until the drop finishes. The component does not persist order.

## Description lists

Use `DescriptionList` and `DescriptionListItem` for named facts. They reuse
list styling while rendering a native `dl` with a `div`, `dt`, and `dd` for
each pair. Rows are static; `leading` is for a decorative icon and the
description is the item's children. Both standard and segmented variants are
available, with segmented as the default. Long terms and values wrap.

```tsx
<DescriptionList>
  <DescriptionListItem term="Manufacturer" leading={<MdSymbol>factory</MdSymbol>}>
    GMK
  </DescriptionListItem>
</DescriptionList>
```

The primary action covers the row; independently focusable controls in the
leading or trailing slot remain separate targets. Do not put interactive controls inside
the primary action. Give each control its own accessible name. Native buttons
and links keep their usual keyboard behavior; disabled buttons are skipped,
while `aria-disabled` actions remain discoverable but cannot activate. Disabled
links omit their destination and block auxiliary activation.

To make a row label a form control, give the control an `id` and use a
`ListItemLabel` with a matching `htmlFor` in the headline:

```tsx
<ListItem trailing={<Switch id="bluetooth" aria-labelledby="bluetooth-label" />}>
  <ListItemLabel id="bluetooth-label" htmlFor="bluetooth">
    Bluetooth
  </ListItemLabel>
</ListItem>
```

Clicking the row activates the associated control, which remains the keyboard
focus target. Other controls in the leading or trailing slots remain independent.
Use this with a single labelable primary control, not alongside a primary row
action. `aria-labelledby` supplies the name required by `Switch`, `Checkbox`,
and `RadioButton`. For [checkbox and radio rows](selection-controls.md#in-lists),
use the leading or trailing slot and the same label pattern. A row containing a
disabled selection control does not show hover or press states for its label.

## Expansion

Use `ExpandableListItem` to reveal nested items in a static or action list:

```tsx
<List variant="segmented" aria-label="Projects">
  <ExpandableListItem headline="Design" leading={<MdSymbol>folder</MdSymbol>}>
    <List aria-label="Design projects">
      <ListItem>
        <ListItemAction onClick={openResearch}>Research</ListItemAction>
      </ListItem>
    </List>
  </ExpandableListItem>
</List>
```

The item uses native `details` and `summary`: each disclosure is independently
operable with Enter or Space, and its expanded state is announced by the browser.
Pass `open` for an initially open item, or `onToggle` to observe changes. The
headline, leading, overline, and supporting slots must not contain interactive
elements or headings. For an independent 48px action beside the disclosure
indicator, use `trailingAction` and give the control an accessible name. The
action does not expand or collapse the row. Its stacking remains within the
item, so it scrolls behind a sticky app bar. When present, expanded content is
associated with the disclosure and remains after the action in keyboard order.
Place other actions in the expanded content. Nested
lists can themselves contain expandable items. Expansion is not supported
inside selection listboxes because options cannot contain interactive controls.
If an item closes while focus is inside it, focus returns to its disclosure.
The expanded parent and unselected nested rows use surface-container-high, and
the narrow indicator's container uses surface-container. These colors differ
from the official List - Expand tokens. The parent list's variant controls the
gap before its expanded content: segmented lists have a 2px gap; standard lists
have none.

Use `containerProps` for attributes on the outer list item when they must also
apply to the independent trailing action and expanded content. `containerStyle`
is merged over any style in `containerProps`.

Disclosures retain their own Tab stops even when the surrounding action list
uses `keyboardNavigation`. Expanded controls are not part of the surrounding
list's arrow-key navigation; a nested list may enable its own. The nested
content slides out from behind the parent and back using the fast spatial
spring when the browser supports intrinsic-size transitions; otherwise it opens
and closes instantly. Reduced motion disables the animation, as does keyboard
activation so that expanded controls are immediately reachable by Tab.

## Selection

Selected option headlines use emphasized body-large typography, preserving the
regular headline's size and line height. Headlines use `WillEmphasize` for width
reservation and smooth typography transitions, disabled for reduced motion.
Rich headline content remains supported. See
[Selection typography](selection-typography.md).

For single or multiple selection, provide `selectionMode` on the list and
control each option with its own `selected` and `onSelectedChange` props:

```tsx
const [catSelected, setCatSelected] = useState(false);
const [dogSelected, setDogSelected] = useState(true);

<List variant="segmented" selectionMode="multiple" aria-label="Pets">
  <SelectableListItem selected={catSelected} onSelectedChange={setCatSelected}>
    Cat
  </SelectableListItem>
  <SelectableListItem
    selected={dogSelected}
    onSelectedChange={setDogSelected}
    supporting="Friendly"
  >
    Dog
  </SelectableListItem>
</List>;
```

React Aria handles focus, navigation, and selection input for selection lists
without changing native action rows. The listbox has a single tab stop.
Focus enters at the selected option, or the first enabled option; arrows
wrap, Home/End jump, and Space or Enter selects. Typeahead matches a plain
text headline; pass `textValue` for a headline rendered with JSX.
The selected checkmark supplements the
container color and `aria-selected`. Options must not contain buttons, links,
switches, or other interactive elements: use an action list for independent
controls. Multiple selection toggles each item independently. In single mode an
unselected item requests `true`, and the caller must clear the previously
selected item; activating the selected item does not deselect it. The caller
owns selection and can update items externally.

## Layout and appearance

Rows have leading, headline, overline, supporting, and trailing slots. One-,
two-, and three-line minimum heights are 56, 72, and 88px. A row with an
overline and supporting text is three-line; set `threeLine` when supporting
text wraps onto two lines. Three-line rows top-align their slots. Content can
grow beyond these minimums for zoom or longer text.
The existing density presets adjust each minimum height and vertical padding by
the density offset, without shrinking text or icons. The one-line interactive
row retains a minimum 48px target at the small preset.

The common MD3 tokens specify surface containers, 16px horizontal padding,
12px between slots, and a 2px segmented gap. Segmented outer corners are 16px,
inner corners 4px; selection changes all corners to 16px and uses the
secondary-container color. The project keeps its squircle corner convention.
Shape changes use the fast spatial spring; container, content, and state-layer
colors use the fast effects spring. Reduced motion disables these transitions.
A dragged item's shadow uses the [elevation timing](elevation.md), including under
reduced motion.
Ripples, visible focus, disabled states, and forced colors are supported.
Swipe gestures are not implemented by these primitives.

Styles load through the shared stylesheet. Storybook's **Components / List**
shows static, multi-action, link, expansion, and single/multiple selection examples.

## Keyset list items

`KeysetListItem` uses the stored keyset palette and thumbnail, with the designer
above the name and the launch period below it. The row links to the keyset
detail page; its trailing share (or edit, for editors and admins) and
external-page icon buttons are separate actions, matching the card footer.
Text wraps when space is
limited so the item can grow beyond the three-line minimum.

Search and My Sets render `KeysetList` when the saved view preference is
`list`. Each group has a separately labelled list and subheading; lists flow
into two columns when the results container is wide enough. It shares
grouping and sorting with the card grid, including repeated
entries for sets with multiple designers. Scoped view transitions animate
result changes, and the selected row's thumbnail and text transition to and
from the detail page. Unsupported transitions and reduced motion update
immediately.
Wide lists follow list and keyboard order from left to right, then top to bottom.
Appending results fills the next available cell without rebalancing existing
items between columns. Each column has rounded outer corners, including when
its last row is unpaired.

## References

The [official MD3 list specifications](https://m3.material.io/components/lists/specs)
are the source of truth for variants, anatomy, tokens, and measurements; see
also [accessibility](https://m3.material.io/components/lists/accessibility).
The [Kyra Labs list reference](https://m3e.kyralabs.dev/components/list/) and
[AndroidX list tokens](https://github.com/androidx/androidx/blob/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens/ListTokens.kt)
inform implementation details. The project uses native controls for action
rows and a listbox for selection instead of adopting Kyra's stack.
