# Search bar

`SearchBar` is a standalone Material 3 Expressive-style search input. It does
not open a search view, provide suggestions or perform searches.

```tsx
import { SearchBar } from "#/shared/components/search-bar";

<search>
  <form action="/search" method="get">
    <SearchBar label="Search keycap sets" name="query" />
    <button type="submit">Search</button>
  </form>
</search>;
```

The required `label` names the native search input and also supplies the
placeholder unless `placeholder` is provided. `name`, `form`, `value`,
`defaultValue`, `onChange`, constraints and `ref` apply to the native input.
Uncontrolled inputs retain native form submission and reset behaviour.
The optional `trailing` slot accepts actions such as labelled icon buttons.
An explicitly disabled input makes that slot inert; a disabled fieldset
also disables native buttons in the slot.

The bar uses a 56px default minimum height, the surface-container-high role,
body-large input text and a full corner shape. It follows the density preference
and follows the requested app-bar sizing: it fills available widths below
312px, then remains 312px wide until half the available width is larger.
Placement and surrounding margins belong to the caller.
Keyboard focus has a visible outline, including in forced-colours mode.
Browser-provided clearing is hidden in favour of a labelled clear icon button.
It appears for non-empty, editable inputs, emits the normal input change event,
and returns focus to the input without submitting or resetting other fields.
Disabled fields (including disabled fieldsets) cannot be cleared.
The custom clear action fades, scales and resizes in and out using the fast motion springs,
without animation when reduced motion is requested. Browsers without
`@starting-style` skip the entry animation on initial render.
Hover and disabled colour changes use the fast effects spring; reduced motion
removes the transition.

Storybook includes an example against the raised app bar's surface colour.

The responsive expanded search view and its focus, suggestions and results
behaviour are intentionally outside this component's current scope.

## References

- [Material search specifications](https://m3.material.io/components/search/specs)
- [Material search guidelines](https://m3.material.io/components/search/guidelines)
- [Kyra Labs search reference](https://m3e.kyralabs.dev/components/search/)
