# Deploy previews

Netlify builds the application and Storybook as separate projects, and both
read the repository's `netlify.toml`.

Its `ignore` command skips Deploy Previews for every pull request unless it has
the `preview` label. Production and other non-pull-request builds always run.
The command reads labels from the public GitHub API without a token; if that
request fails, the build is skipped.

Adding a label does not start a build. After labelling a pull request, push a
commit, comment `@dependabot rebase` on a Dependabot pull request, or retry the
deploy in Netlify.
