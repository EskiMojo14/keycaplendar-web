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
