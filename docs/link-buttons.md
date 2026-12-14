# Link buttons

Use `Button` and `IconButton` for actions. For navigation, their link variants
render real anchors while keeping the same colors, sizes, density, hit targets,
spring motion, and ripples. Icon links require a tooltip; text-link tooltips are optional.

```tsx
import { ExternalLinkButton, InternalLinkButton } from "#/shared/components/buttons/button";
import {
  ExternalLinkIconButton,
  InternalLinkIconButton,
} from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";

<ExternalLinkButton href="https://m3.material.io/">Material Design</ExternalLinkButton>;

<InternalLinkButton to="/" hash="calendar">
  Calendar
</InternalLinkButton>;

<ExternalLinkIconButton
  href="https://m3.material.io/"
  tooltip="Material Design"
  icon={<MdSymbol>open_in_new</MdSymbol>}
/>;

<InternalLinkIconButton to="/" icon={<MdSymbol>home</MdSymbol>} tooltip="Home" />;
```

External variants accept native anchor props, including `href`, `target`, `rel`,
`download`, event handlers, and an `HTMLAnchorElement` ref. They do not require a
router or automatically open a new tab.

Internal variants are TanStack Router's
[`createLink`](https://tanstack.com/router/latest/docs/framework/react/guide/custom-link)
applied directly to the external variants. Use them inside a router provider with
typed `to`, `params`, `search`, `hash`, `preload`, and active/inactive props.
Router navigation and preloading remain owned by TanStack Router.

Keyset cards and detail headings use an outlined **Open page** external link to
the keyset's stored `details` URL, with `target="_blank"` and
`rel="noopener noreferrer"`. This is separate from the card's primary internal
detail link and from sharing the application's canonical URL. The two Open page
buttons participate in the existing card-to-detail position transition; see
[Keyset cards](cards.md#keyset-cards).

## Forwarding internal link options

When a component forwards link props to an existing internal-link component,
use TanStack Router's
[`ValidateLinkOptions`](https://tanstack.com/router/latest/docs/guide/type-utilities#type-checking-link-options-with-validatelinkoptions)
at the public inference site, or `ValidateLinkOptionsArray` for an array of
link options. Specify the router and inferred options types in the public
signature. A more permissive implementation overload can forward the props
without assertions. See the linked guide for single-link and array examples.

These utilities only validate types: forward the options to an existing
router-aware internal link to render the destination and navigate. Do not call
`createLink` again on a wrapper around one, or forward router options to an
external link, which expects a native `href`.

## Button family organization

Button-related components live together in
[`src/shared/components/buttons/`](../src/shared/components/buttons/), with
separate `button`, `button-group`, `fab`, `icon-button`, `share-button`, and `split-button`
modules. Storybook groups them under **Components / Buttons**.

Imports now use `#/shared/components/buttons/<module>`; the leaf module names
and component APIs are unchanged. Existing Storybook story IDs remain stable,
so saved story links still work.

## Sharing links

Use `ShareButton` for sharing an absolute URL. It accepts icon-button appearance,
tooltip placement and native button props; it owns its action, icon and accessible
name. Native sharing shows **Share**; unsupported sharing shows **Copy link** and
confirms a successful clipboard write in a snackbar. Cancellation is quiet,
but sharing and clipboard failures are logged and shown in an error snackbar.
The default accessible names are **Share this link** and **Copy link to
clipboard**; `tooltipAsLabel` uses the shorter tooltip as the name instead.
The button uses the application's Redux snackbar provider.

```tsx
import { ShareButton } from "#/shared/components/buttons/share-button";

<ShareButton url="https://example.com/catalogue/lich" color="standard" />;
```

Consumers choose the URL. Keyset details supply their canonical descriptive URL
without search parameters or fragments; the shared button has no catalogue or
account dependencies.

## Link semantics

Links retain native Enter activation, Space scrolling, modified clicks, and
context-menu/new-tab behavior. Icon-only links require a short plain `tooltip`
as their accessible name; decorative icon text does not enter the name.
See [Tooltips](tooltips.md) for supplemental descriptions and rich hints.

Links are not toggle buttons, so they do not accept `selected` or `aria-pressed`.
Use `aria-current="page"` for the current page; internal links receive it from
the router automatically. It applies the corresponding selected visual styles,
including emphasized typography and matching letter spacing for text links.
Text buttons and their link variants reserve plain-text label widths with
`WillEmphasize` at every size. The regular and selected font variables drive both
measurement and visible typography. `WillEmphasize` owns weight transitions,
using the fast effects spring and switching immediately for reduced motion.
See [Selection typography](selection-typography.md).

`disabled` removes the destination and takes the link out of sequential keyboard
navigation. `aria-disabled` also removes the destination and blocks activation,
but keeps the link focusable with its accessible name and tooltip.
Both suppress ripples and activation callbacks. Removing the destination also
prevents navigation through modified clicks, middle clicks, and context menus.
Native interest invokers do not display a visual tooltip on anchors without a
destination, so keep important disabled-state explanations visible.

All four link variants also accept `loading` and `loadingShape`. This shows a
centered, trackless circular indicator, preserves the accessible name and width,
and temporarily blocks navigation without applying disabled colors. See
[Progress and loading buttons](progress.md) for behavior and examples.

## Custom icon button shapes

`IconButton` and its link variants accept a normalized `RoundedPolygon` in
`shape` instead of `"round"` or `"square"`. Optionally, `pressedShape`
temporarily changes the shape during a pointer or keyboard press, while
`selectedShape` applies to a selected toggle or a link with
`aria-current="page"`. The pressed shape takes precedence while held. Both
state shapes require a polygon `shape`, not `"round"` or `"square"`.

```tsx
import { materialShape } from "@kyralabs/m3e-shapes";

const flower = materialShape("Flower");
const sunny = materialShape("Sunny");
const verySunny = materialShape("VerySunny");

<IconButton
  tooltip="Favourite"
  icon={<MdSymbol>favorite</MdSymbol>}
  selected={selected}
  onClick={() => setSelected(!selected)}
  shape={flower}
  selectedShape={sunny}
  pressedShape={verySunny}
/>;
```

Polygons must fit the unit square and leave room around the center for the icon
and loading indicator. Keep polygon instances stable between renders. Custom
shapes replace the surface and outline, and clip the state layer and ripple;
the native control, focus outline, and hit target remain unclipped. Reduced
motion switches shapes without animation. Shape transitions interrupted by a
third target first return to or complete the current matched pair.
See the [shape foundations](../src/shared/styles/shape.mdx) for Material
presets and custom polygon construction.
