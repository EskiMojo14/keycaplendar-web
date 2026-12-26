# Dependency updates

Dependency updates arrive as pull requests that merge themselves once CI
passes.

## Sources

- **Dependabot** (`.github/dependabot.yml`) checks npm packages and GitHub
  Actions daily at 09:00 UTC, waiting a day after each release. Minor and
  patch npm updates share one grouped pull request; Storybook packages and
  GitHub Actions have their own groups.
- **Bump pnpm** and **Bump Vite+** (`.github/workflows/bump-*.yml`) run at the
  same time. Each picks the newest stable release published at least 24 hours
  ago and opens or updates the `chore/bump-pnpm` or `chore/bump-vite-plus`
  pull request. Dependabot ignores `@types/node`, which follows
  `.node-version`, and the Vite+, Vite, and Vitest packages, which
  `vp migrate` keeps aligned. The Vite+ bump also updates the section of
  `AGENTS.md` that Vite+ manages.

The bump workflows create pull requests with the `BOT_GH_TOKEN` repository
secret, because pull requests opened with the default `GITHUB_TOKEN` do not
trigger CI.

## Automerge

The "Require CI" repository ruleset requires the CI workflow's "Checks and
build", "Tests", and "End-to-end tests" jobs to pass before anything merges
into `main`. Repository administrators can bypass it.

Automerge is enabled, using rebase merges, for:

- Dependabot minor and patch updates, by `dependabot-automerge.yml`.
- Every pnpm and Vite+ bump pull request, by the bump workflows.

Dependabot major and prerelease updates wait for manual review.

All three workflows enable automerge with `BOT_GH_TOKEN`. Merges enabled with
the default `GITHUB_TOKEN` don't trigger CI on `main`, and GitHub doesn't
reliably delete their branches. Workflows triggered by Dependabot can't read
Actions secrets, so the token is stored twice: as an Actions secret and as a
Dependabot secret. Update both when rotating it.

Pull requests, including Dependabot's, skip Netlify Deploy Previews unless
labelled; see [Deploy previews](deploy-previews.md).
