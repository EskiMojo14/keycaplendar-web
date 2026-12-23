import { useState } from "react";
import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { Checkbox } from ".";

const meta = preview.meta({
  title: "Components/Checkbox",
  component: Checkbox,
  args: { children: "Email me when a set launches" },
  parameters: {
    layout: "centered",
    controls: { include: ["children", "defaultChecked", "disabled", "indeterminate"] },
    docs: {
      description: {
        component:
          "A native checkbox styled to the [Material 3 specs](https://m3.material.io/components/checkbox/specs). Use a visible label or give the input an accessible name. Use indeterminate for a parent option when only some of its children are checked.",
      },
    },
  },
});

export const Default = meta.story({});

export const Checked = meta.story({
  args: { defaultChecked: true },
});

function NotificationCheckboxes() {
  const [launches, setLaunches] = useState(true);
  const [restocks, setRestocks] = useState(false);
  const allChecked = launches && restocks;
  const someChecked = launches || restocks;

  return (
    <fieldset style={{ display: "grid" }}>
      <legend>Email notifications</legend>
      <Checkbox
        checked={allChecked}
        indeterminate={someChecked && !allChecked}
        onChange={(event) => {
          setLaunches(event.currentTarget.checked);
          setRestocks(event.currentTarget.checked);
        }}
      >
        All notifications
      </Checkbox>
      <Checkbox checked={launches} onChange={(event) => setLaunches(event.currentTarget.checked)}>
        New launches
      </Checkbox>
      <Checkbox checked={restocks} onChange={(event) => setRestocks(event.currentTarget.checked)}>
        Restocks
      </Checkbox>
    </fieldset>
  );
}

export const Indeterminate = meta.story({
  parameters: { controls: { disable: true } },
  render: () => <NotificationCheckboxes />,
  play: async ({ canvas }) => {
    await expect(
      canvas.getByRole("checkbox", { name: "All notifications" }),
    ).toBePartiallyChecked();
  },
});

export const ErrorState = meta.story({
  name: "Error",
  parameters: { controls: { disable: true } },
  render: () => (
    <div>
      <Checkbox required aria-invalid aria-describedby="terms-error">
        I accept the terms
      </Checkbox>
      <p id="terms-error">Accept the terms to continue.</p>
    </div>
  ),
});

export const Disabled = meta.story({
  parameters: { controls: { disable: true } },
  render: () => (
    <div style={{ display: "grid" }}>
      <Checkbox disabled>Disable email updates</Checkbox>
      <Checkbox defaultChecked disabled>
        Receive account updates
      </Checkbox>
      <Checkbox disabled indeterminate>
        Includes some account updates
      </Checkbox>
    </div>
  ),
});
