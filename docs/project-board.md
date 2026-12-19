# Project board

Planned and in-flight work is tracked on the
[Keycaplendar project board](https://github.com/users/EskiMojo14/projects/1)
(user project 1, owned by `EskiMojo14`). Every open issue and every authored
pull request should be on the board, with a status that matches its current
state.

## What belongs on the board

- **Issues:** all of them, including bugs filed while working on something
  else (see [AGENTS.md](../AGENTS.md#git)).
- **Pull requests:** feature, fix, refactor, documentation, and CI pull
  requests, including every pull request in a stack.
- **Not tracked:** Dependabot and toolchain bump pull requests, such as
  `build(deps)` or `chore: bump Vite+`. They follow the
  [dependency update workflow](dependency-updates.md) instead.

## Statuses

The board uses only the Status field. Priority, Size, Estimate, dates, and
milestones are unused.

| Status      | Meaning                                                                          |
| ----------- | -------------------------------------------------------------------------------- |
| Backlog     | Accepted, but not planned for upcoming work.                                     |
| Todo        | Planned and ready to pick up.                                                    |
| In progress | Being worked on, including pull requests that are still drafts.                  |
| In review   | A pull request is ready for review. For an issue, a linked pull request is open. |
| Done        | Merged or resolved.                                                              |
| Not planned | Closed without being done.                                                       |

Move an item when its state changes, not at the end of a session. Set draft
pull requests to In progress, not In review, and move them to In review once
they're marked ready for review.

## Built-in workflows

The board has GitHub's built-in project workflows enabled: auto-add (including
sub-issues), item added, item closed, pull request linked to issue, pull
request merged, and auto-close issue. Their filters and target statuses are
configured in the board's settings and aren't visible through the API, so
don't rely on them without checking the result. In practice:

- Opening a pull request with `Fixes #123` moves the linked issue to In review.
- New pull requests haven't been added automatically. Pull requests opened
  with `gh pr create` or `gh stack submit` have to be added by hand.
- Check that merged pull requests and closed issues reach Done or Not planned.

## Updating the board from the command line

Add an issue or pull request, then set its status:

```bash
gh project item-add 1 --owner EskiMojo14 --url <issue-or-pull-request-url> --format json --jq .id
gh project field-list 1 --owner EskiMojo14 --format json  # Status field and option IDs
gh project item-edit --project-id <project-id> --id <item-id> \
  --field-id <status-field-id> --single-select-option-id <option-id>
```

`gh project item-add` returns the existing item when the URL is already on the
board, so it's safe to run again. List the board's current state with
`gh project item-list 1 --owner EskiMojo14 --limit 300 --format json`.
`gh project` needs a token with the `project` scope
(`gh auth refresh -s project`).

## Stacked pull requests

`gh stack submit` creates and updates pull requests but doesn't touch the
board. After submitting, add any new pull requests in the stack and set their
status: `gh stack submit --auto` creates drafts, which go to In progress, and
`--open` creates pull requests ready for review, which go to In review. Each
layer's linked issues move as that layer's pull request is opened and merged.
