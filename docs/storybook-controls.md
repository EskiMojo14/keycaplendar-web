# Storybook controls

Give every story file an explicit title, grouping related components where
appropriate.

Show only args that affect the rendered story. Hide story-owned values with
`argTypes.<prop>.table.disable`, including gallery dimensions and controlled
selection.

Use `parameters.controls.include` when a story forwards only a subset of args,
or `parameters.controls.disable` when it does not consume args at all. Reserve
`control: false` for applicable props that do not have a useful editor, such as
React elements; it leaves the argument row visible.
