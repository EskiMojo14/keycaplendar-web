import { expect } from "storybook/test";

import { TextField } from "#/shared/components/text-field";
import preview from "#storybook/preview";

import { FieldRequirements, RequiredFieldsKey } from ".";

const fields = (
  <div style={{ display: "grid", gap: 16, inlineSize: 280 }}>
    <TextField label="Name" required />
    <TextField label="Country code" supportingText="e.g. GB" />
    <TextField label="Website" type="url" required supportingText="Use the official shop." />
  </div>
);

const meta = preview.meta({
  title: "Components/Field requirements",
  component: FieldRequirements,
  args: { marking: "asterisk", children: fields },
  argTypes: {
    marking: { control: "inline-radio", options: ["asterisk", "optional", "required"] },
    children: { table: { disable: true } },
  },
  parameters: { controls: { include: ["marking"] } },
});

export const Asterisk = meta.story({
  render: (args) => (
    <FieldRequirements {...args}>
      <div style={{ display: "grid", gap: 16 }}>
        <RequiredFieldsKey />
        {args.children}
      </div>
    </FieldRequirements>
  ),
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Fields marked * are required.")).toBeVisible();
    // Name and Website are required.
    await expect(canvas.getAllByText("*")).toHaveLength(2);
  },
});

export const Optional = meta.story({
  args: { marking: "optional" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("*")).not.toBeInTheDocument();
    await expect(canvas.getByRole("textbox", { name: "Country code" })).toHaveAccessibleDescription(
      "Optional, e.g. GB",
    );
  },
});

export const Required = meta.story({
  args: { marking: "required" },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText("*")).not.toBeInTheDocument();
    await expect(canvas.getByRole("textbox", { name: "Website" })).toHaveAccessibleDescription(
      "Required, use the official shop.",
    );
  },
});
