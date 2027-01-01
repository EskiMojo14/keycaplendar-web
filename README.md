# KeycapLendar

KeycapLendar is a TanStack Start web application for presenting keyboard
keycap-related information. Its implementation and design system are actively
being developed.

## Get Started

Install dependencies and start the local development server:

```bash
pnpm install
pnpm dev
```

The application is available at `http://localhost:3001`.

Browse the Material 3 foundations and component work locally with Storybook:

```bash
pnpm storybook
```

## Theme and Contrast

The default palette is generated from the two seeds in
`scripts/generate-palette.ts`. After changing them, regenerate the palette:

```bash
vp run generate-palette
```

The generated `src/shared/styles/palette.gen.css` file pairs light and dark
tokens with `light-dark()` and is used by the PostCSS `@extend` pipeline.
Generation rejects duplicate or mismatched tokens.
It also writes the colour picker's preset colours to
`src/shared/components/color-picker/preset-colors.gen.css`.

## Contributor Documentation

For development commands and validation, see [CONTRIBUTING.md](CONTRIBUTING.md).
For repository conventions and technical documentation, see
[AGENTS.md](AGENTS.md) and the [technical documentation catalog](docs/README.md).
