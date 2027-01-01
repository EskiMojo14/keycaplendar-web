# Floating action button

`Fab` is an icon-only button for the most important action on a screen. Its
required, concise plain `tooltip` supplies its accessible name; the icon is decorative.

```tsx
import { Fab } from "#/shared/components/buttons/fab";
import { MdSymbol } from "#/shared/components/symbol";

<Fab tooltip="Create set" icon={<MdSymbol>add</MdSymbol>} onClick={createSet} />;
```

The default baseline size is 56px; `size="medium"` and `size="large"` use 80px
and 96px containers. The default color is `primary-container`; secondary and
tertiary containers, their solid colors, and their fixed and fixed-dim colors,
such as `primary-fixed` and `primary-fixed-dim`, are also available. Fixed
colors keep the same tone in light and dark themes and pair with `on-*-fixed`
content. FABs retain the
project's squircle corners and use the shared icon button's ripple,
tooltip, loading, disabled, ref, and native button behavior. Set
`loadingShape="wavy"` to opt into a wavy [loading indicator](progress.md#loading-buttons).
FABs do not change size with density. This component does not position itself or provide an
extended text-label variant. Use the [navigation rail FAB slot](navigation.md)
for responsive placement in the application shell; otherwise the caller must
keep it clear of navigation, content, and safe areas.

## Links

Use `InternalLinkFab` for typed application destinations and `ExternalLinkFab`
for ordinary anchor links. Both reuse the shared link icon button, preserving
anchor refs, modifier clicks, opening in a new tab, loading and disabled
behaviour. Their appearance props match `Fab`.

```tsx
import { InternalLinkFab } from "#/shared/components/buttons/fab";

<InternalLinkFab
  to="/manage/keysets/create"
  tooltip="Add keyset"
  icon={<MdSymbol>add</MdSymbol>}
/>;
```

Use links rather than a button calling `navigate` when the action is navigation.

See **Components / FAB** in Storybook. References: [Material Design FAB](https://m3.material.io/components/floating-action-button/overview)
and [Kyra Labs FAB](https://m3e.kyralabs.dev/components/fab/).

## FAB menu

`FabMenu` opens related actions from a FAB. On phones and small tablets (up to
904px), it shows expressive actions above a 56px close button. Wider
screens use the standard anchored [command menu](menus.md). Supply
`FabMenuItem` buttons for phones and small tablets and `MenuItem` actions for wider screens.
Use two to six closely related actions.

```tsx
import { FabMenu, FabMenuItem } from "#/shared/components/buttons/fab-menu";
import { MenuItem } from "#/shared/components/menu";
import { MdSymbol } from "#/shared/components/symbol";

<FabMenu
  aria-label="Create"
  icon={<MdSymbol>add</MdSymbol>}
  mobileMenu={
    <>
      <FabMenuItem icon={<MdSymbol>description</MdSymbol>} onClick={createDocument}>
        Document
      </FabMenuItem>
      <FabMenuItem icon={<MdSymbol>folder</MdSymbol>} onClick={createFolder}>
        Folder
      </FabMenuItem>
    </>
  }
  webMenu={
    <>
      <MenuItem icon={<MdSymbol>description</MdSymbol>} onClick={createDocument}>
        Document
      </MenuItem>
      <MenuItem icon={<MdSymbol>folder</MdSymbol>} onClick={createFolder}>
        Folder
      </MenuItem>
    </>
  }
/>;
```

`color` selects the primary, secondary or tertiary FAB and expressive menu colours;
`size` controls the closed FAB. The close button remains 56px with a 20px icon, and
aligns to the FAB's top trailing corner. `menuColor` and `menuAlign` control the standard
menu. Supply an accessible name describing the actions. Both presentations
share `Menu`'s keyboard navigation, dismissal, disabled actions and browser
fallbacks. The wider menu also accepts link items. The open menu closes if the viewport crosses the
navigation bar breakpoint. Position the component and provide safe-area margins in the caller.
Keep the two sets of actions equivalent.
On phones and small tablets, the FAB changes size, shape and colour while the actions emerge
upwards in sequence. Reduced motion removes the spatial movement.

See **Components / Buttons / FAB menu** in Storybook and
[Material Design FAB menu](https://m3.material.io/components/fab-menu/overview).

## Custom shapes

Pass a normalized `RoundedPolygon` in `shape` to replace the default surface.
Optionally provide `pressedShape` to morph the surface on pointer or keyboard
press and back on release:

```tsx
import { materialShape } from "@kyralabs/m3e-shapes";

const flower = materialShape("Flower");
const verySunny = materialShape("VerySunny");

<Fab
  tooltip="Create set"
  icon={<MdSymbol>add</MdSymbol>}
  shape={flower}
  pressedShape={verySunny}
/>;
```

FABs use the icon button's [custom shape support](link-buttons.md#custom-icon-button-shapes).
Their [silhouette elevation](elevation.md) approximates the normal FAB shadow.
