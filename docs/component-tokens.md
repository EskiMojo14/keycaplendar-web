# Component tokens

Styles use three classes of token, following
[Material's design tokens](https://m3.material.io/foundations/design-tokens/overview):

| Class     | Prefix       | Use                                                                                                      |
| --------- | ------------ | -------------------------------------------------------------------------------------------------------- |
| Reference | `--md-ref-`  | Raw values that system tokens build on. Only [typefaces](../src/shared/styles/typography.mdx) have them. |
| System    | `--md-sys-`  | Shared roles, such as colours, type styles and corners.                                                  |
| Component | `--md-comp-` | One component's values, which other components and routes can override.                                  |

Shared components all follow this. Route-specific components aren't shared, so
they use system tokens directly and override the component tokens of what they
contain.

## Choosing what to expose

Add a component token when a value is any of these:

- overridden from outside the component
- different between its variants or states
- a design value shared by several of its rules, such as a data table's outline
  colour or row height

Otherwise, use the system token or value directly. A value that's used once and
never changes doesn't need a token.

Name tokens `--md-comp-<component>-<part>-<property>`, using Material's name for
the part and property where it has one, such as
`--md-comp-button-label-text-color`.

A component built on another has its own tokens and feeds them to the inner
one's. A floating action button is an icon button, so its variants set
`--md-comp-fab-container-color`, which it passes to
`--md-comp-icon-button-container-color`.

Labels in `WillEmphasize` keep the shared `--selected-font` and
`--unselected-font` properties, which it reads. See
[Selection typography](selection-typography.md).

## Private and shared properties

Start a property with `--_` when only its own component uses it, such as a
measurement, a position set from JavaScript, or animation progress:
`--_data-table-header-depth`, `--_slider-thumb-position`. Never set or read these
from another component or a route. Keep the component's name after the prefix,
because custom properties inherit into nested components.

Properties that several components share for layout have no prefix, such as
`--navigation-rail-block-size`, `--main-margin` and `--popover-gap`.

## Declaring tokens

Declare defaults on the component's root element, not `:root`. A custom property
resolves its `var()` references where it's declared, so colour tokens on `:root`
would ignore a nested palette or theme.

Variants and states then reassign the token, and only the root sets the property:

```css
.button {
  --md-comp-button-container-color: var(--md-sys-color-primary);

  background: var(--md-comp-button-container-color);

  &--color-tonal {
    --md-comp-button-container-color: var(--md-sys-color-secondary-container);
  }
}
```

## Overriding tokens

Set the token on the component's own element, through its class or `style`. A
value set on an ancestor is replaced by the component's default.

```css
.confirm__action--destructive:not(:disabled, [aria-disabled="true"]) {
  --md-comp-button-container-color: var(--md-sys-color-error);
  --md-comp-button-label-text-color: var(--md-sys-color-on-error);
}
```

The exceptions are tokens that the component reads with a fallback, such as
`var(--md-comp-symbol-size, 24)`, instead of declaring a default. Those inherit,
so a container can set them for everything inside. The symbol tokens, indicator
sizes, `--md-comp-empty-state-icon-size` and the buttons' disabled colours work
this way: a vibrant toolbar sets `--md-comp-button-disabled-color` on its surface
to recolour every disabled button inside.

Don't set the underlying property instead. A `background` or `color` on the
button would also replace its selected and disabled colours, because those only
change the token. Token overrides compete with the component's variant and state
rules by specificity as usual, so exclude disabled elements if the override is
specific enough to beat them.

Layout, such as margins, padding and flex sizing, doesn't need tokens. Set those
properties directly. Corners that depend on an element's place in a group, such as
those of list and menu items, are also set directly, because each corner has its
own rules.

Don't use `inherit` as a token's value: it inherits the token, not the property.
Use the parent component's own colour token instead.
