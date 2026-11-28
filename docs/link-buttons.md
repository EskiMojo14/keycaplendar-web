# Link buttons

Use `Button` and `IconButton` for actions. For navigation, their link variants
render real anchors while keeping the same colors, sizes, density, hit targets,
spring motion, ripples, and opt-in tooltips.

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
  aria-label="Material Design"
  icon={<MdSymbol>open_in_new</MdSymbol>}
/>;

<InternalLinkIconButton
  to="/"
  aria-label="Home"
  icon={<MdSymbol>home</MdSymbol>}
  tooltip="Return to the calendar"
/>;
```

External variants accept native anchor props, including `href`, `target`, `rel`,
`download`, event handlers, and an `HTMLAnchorElement` ref. They do not require a
router or automatically open a new tab.

Internal variants are TanStack Router's
[`createLink`](https://tanstack.com/router/latest/docs/framework/react/guide/custom-link)
applied directly to the external variants. Use them inside a router provider with
typed `to`, `params`, `search`, `hash`, `preload`, and active/inactive props.
Router navigation and preloading remain owned by TanStack Router.

## Button family organization

Button-related components live together in
[`src/shared/components/buttons/`](../src/shared/components/buttons/), with
separate `button`, `button-group`, `fab`, `icon-button`, and `split-button`
modules. Storybook groups them under **Components / Buttons**.

Imports now use `#/shared/components/buttons/<module>`; the leaf module names
and component APIs are unchanged. Existing Storybook story IDs remain stable,
so saved story links still work.

## Link semantics

Links retain native Enter activation, Space scrolling, modified clicks, and
context-menu/new-tab behavior. Icon-only links need `aria-label`,
`aria-labelledby`, or a plain `tooltip` with `tooltipAsLabel`; decorative icon
text does not enter the accessible name.
See [Tooltips](tooltips.md) for supplemental descriptions and rich hints.

Links are not toggle buttons, so they do not accept `selected` or `aria-pressed`.
Use `aria-current="page"` for the current page; internal links receive it from
the router automatically. It applies the corresponding selected visual styles,
including emphasized typography and matching letter spacing for text links.

`disabled` removes the destination and takes the link out of sequential keyboard
navigation. `aria-disabled` also removes the destination and blocks activation,
but keeps the link focusable with its accessible name and tooltip description.
Both suppress ripples and activation callbacks. Removing the destination also
prevents navigation through modified clicks, middle clicks, and context menus.
Native interest invokers do not display a visual tooltip on anchors without a
destination, so keep important disabled-state explanations visible.

All four link variants also accept `loading`. This shows a centered, trackless
circular indicator, preserves the accessible name and width, and temporarily
blocks navigation without applying disabled colors. See
[Progress and loading buttons](progress.md) for behavior and examples.
