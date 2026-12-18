# Deploy previews

Netlify builds the application and Storybook as separate projects, and both
read the repository's `netlify.toml`.

Its `ignore` command skips Deploy Previews for Dependabot pull requests
(`dependabot/*` branches) unless the pull request has the `preview` label.
Production builds and all other pull requests always build. The command reads
labels from the public GitHub API without a token; if that request fails, the
build is skipped.

Adding a label does not start a build. After labelling a pull request, comment
`@dependabot rebase` or retry the deploy in Netlify.
