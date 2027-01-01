# Material Design references

Use these references when building or revising the shared component system.

## Jetpack Compose

Jetpack Compose Material 3 is the source of truth for component values, such as
colours, sizes, shapes, elevation and motion, because the published guidelines
can lag behind it.

- [Component source](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3):
  Take values from the component code, which doesn't always use the matching token.
- [Design tokens](https://github.com/androidx/androidx/tree/androidx-main/compose/material3/material3/src/commonMain/kotlin/androidx/compose/material3/tokens):
  Use these where a comment in the component code marks its value as outdated.
- [Material Color Utilities](https://github.com/material-foundation/material-color-utilities):
  Palette and colour role generation. Its 2025 rules include
  [dim roles](image-palettes.md#dim-roles) meant for Wear OS.

Don't copy placeholder values, or experimental options that are off by default.

Compose is designed mainly for touch, so hover is rarely seen there. Follow it for
which values change on hover, but check how hover feels with a mouse, and compare
[Material Web](#material-web) for timing.

## Official MD3 guidance

- [Material Design 3](https://m3.material.io/): Component specifications,
  usage guidelines, accessibility guidance, styles, and design tokens.
- [Components](https://m3.material.io/components): Check the relevant component's
  specs, guidelines, and accessibility sections together.
- [Styles](https://m3.material.io/styles): Color, typography, elevation, shape,
  and motion guidance.

Official MD3 guidance is the source of truth for usage and accessibility. Where
its values differ from Compose, follow Compose. Document deliberate project
adaptations in the affected component's documentation.

## Material Web

[Material Web](https://github.com/material-components/material-web) is Google's web
component library. Use it as a second opinion on Compose's values, especially for
hover and other mouse behaviour, not as a source of truth. It's in
[maintenance mode](https://github.com/material-components/material-web/discussions/5642),
so its parts differ in age:

- [Design tokens](https://github.com/material-components/material-web/tree/main/tokens/versions/latest/sass):
  Include M3 Expressive values. Compare these first.
- [Expressive components](https://github.com/material-components/material-web/tree/main/labs/gb):
  Experimental and incomplete, so a missing state isn't evidence against Compose.
- Finished components, such as `button` and `progress`: Mostly predate M3 Expressive,
  but show how Google handles hover and shadows on the web.

Where Material Web and Compose disagree, check both sources and how the result
looks in the browser. Document any choice that departs from Compose with the
affected component.

## Web implementation reference

- [Kyra Labs M3 Expressive Web](https://github.com/kyra-labs/m3exp-web)
  (`@kyralabs/m3exp-web`): Reference implementations for MD3 and M3 Expressive
  components, CSS, motion, and shape geometry.
- [Documentation](https://m3e.kyralabs.dev/): Component APIs, examples, and
  implementation notes with upstream source references.
- [Playground](https://m3epg.kyralabs.dev/): Interactive component examples.

Consult this alongside the official guidelines for web implementation details;
it is an independent project, not the MD3 specification. Verify relevant behavior
against Compose and MD3, and preserve our existing component APIs, tokens,
accessibility, stylesheet-loading conventions, and squircle corners. Using it as a reference
doesn't imply adopting its full stack or adding dependencies.

Our [loading indicator](loading-indicator.md) already uses its standalone
`@kyralabs/m3e-shapes` package for Material shape geometry.
