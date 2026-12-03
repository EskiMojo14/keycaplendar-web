# Checkboxes and radio buttons

Use [`Checkbox`](../src/shared/components/checkbox/index.tsx) for independent
choices or a select-all control. Use
[`RadioButton`](../src/shared/components/radio-button/index.tsx) to choose one
option from a group. Both use native inputs, so the browser handles keyboard
interaction, validation, form submission, and reset.

```tsx
<>
  <Checkbox name="notify" value="yes">
    Email me when a set launches
  </Checkbox>

  <fieldset>
    <legend>Delivery speed</legend>
    <RadioButton name="delivery" value="standard" defaultChecked>
      Standard
    </RadioButton>
    <RadioButton name="delivery" value="express">
      Express
    </RadioButton>
  </fieldset>
</>
```

Give each control visible label text, `aria-label`, or `aria-labelledby`.
Clicking the visible label activates the input. If naming the input with a
separate visible label, use both `htmlFor` and `aria-labelledby` to link them.
Keep links and other interactive elements outside the label.

Use `checked` with `onChange` for controlled inputs, or `defaultChecked` when
the browser should own selection. The ref points to the native input;
`className` applies to the wrapping label.

Pointer, label and keyboard changes give preference-gated selection haptics.
Checking a checkbox or choosing a different radio plays `toggleOn`; unchecking
plays `toggleOff`. Re-selecting a checked radio, programmatic updates, disabled
controls and form resets stay silent. Sound and haptics preferences apply
independently. See [Haptics](haptics.md) and [Sounds](sounds.md).

`name`, `value`, `required` and `form` reach the native input. Use `form` to
associate controls outside their form; radio exclusivity still follows the
shared form and name. Multiple checked checkboxes with one name submit repeated
entries (`FormData.getAll(name)`). Unchecked and disabled controls, including
those inside disabled fieldsets, are omitted. Reset restores `defaultChecked`
without change events; cancelling reset preserves selections. See
[Native forms](native-forms.md).

- Set `indeterminate` on a parent checkbox when some, but not all, child
  options are checked. The caller owns the mixed state; update it in response
  to `onChange`. The dash does not change validation or submission: those
  still use the underlying `checked` value.
- For a checkbox error, associate a visible error message using
  `aria-describedby`. `aria-invalid` or interactive native validation
  (`:user-invalid`) applies the Material error colors.
- Radio options share a `name` and each have a distinct `value`. The group
  belongs in a `fieldset` with a `legend`. Tab enters the group, arrow keys
  move selection, and Space selects the focused option. `required` on a radio
  requires a selection for the group.

## In lists

Put a checkbox or radio in the `leading` or `trailing` slot of a
[`ListItem`](lists.md). Use a `ListItemLabel` with matching `htmlFor` and
`aria-labelledby` so the row acts as the label, just like a switch row:

```tsx
<ListItem trailing={<Checkbox id="tracking" aria-labelledby="tracking-label" />}>
  <ListItemLabel id="tracking-label" htmlFor="tracking">
    Email tracking updates
  </ListItemLabel>
</ListItem>
```

For radio rows, wrap the list in a `fieldset` with a `legend`, then give each
row's radio the same `name` and its own `id` and `value`. Like a switch, the
control takes up 32px vertically in the slot without giving up its 48px hit
target. Do not put these inputs inside a primary row action or a selectable
listbox option.

## Material 3 styling

The [checkbox specs](https://m3.material.io/components/checkbox/specs) call for
an 18px box with 2px corners, a 2px unchecked outline, and a filled box with a
check or dash when selected. The
[radio specs](https://m3.material.io/components/radio-button/specs) use a 20px
ring and a 10px selection dot. Both keep a 40px circular state layer and a
48px minimum hit target at all densities. The shared label hosts the
unbounded ripple, and keyboard focus draws a secondary-colored outline.

The web implementation uses the project's spring tokens for the checkbox
stroke and radio dot transitions. Reduced motion removes spatial transitions;
forced-colors mode shows the browser's own checkbox or radio indicator.
