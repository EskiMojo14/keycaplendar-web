# Contributing

## Setup

This repository uses pnpm and Vite+.

```bash
pnpm install
pnpm dev
```

The development server runs on port 3000.

## Validation

Run the project tests and checks before handing off changes:

```bash
vp test
vp check
```

Run Storybook and build the application when validating the relevant surface:

```bash
pnpm storybook
pnpm build
```

## Theme generation

After editing `src/shared/styles/exports/`, regenerate the CSS palette:

```bash
vp run generate-palette
```

Read [AGENTS.md](AGENTS.md) for repository-specific agent instructions.
