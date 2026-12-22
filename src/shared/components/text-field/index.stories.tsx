import { useState } from "react";
import { expect, fn } from "storybook/test";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { TextField } from ".";

const meta = preview.meta({
  title: "Components/Text field",
  component: TextField,
  args: { onChange: fn() },
  argTypes: {
    label: { control: "text" },
    variant: { control: "inline-radio", options: ["outlined", "filled"] },
    multiline: { table: { disable: true } },
    type: {
      control: "select",
      options: ["text", "email", "number", "password", "search", "tel", "url"],
    },
    supportingText: { control: "text" },
    error: { control: "text" },
    disabled: { control: "boolean" },
    readOnly: { control: "boolean" },
    required: { control: "boolean" },
    placeholder: { control: "text" },
    prefix: { control: "text" },
    suffix: { control: "text" },
    leadingIcon: { control: false },
    trailingIcon: { control: false },
  },
  parameters: {
    controls: {
      include: [
        "label",
        "variant",
        "type",
        "supportingText",
        "error",
        "disabled",
        "readOnly",
        "required",
        "placeholder",
        "prefix",
        "suffix",
        "leadingIcon",
        "trailingIcon",
      ],
    },
    docs: {
      description: {
        component:
          "Filled or outlined MD3 Expressive native text field with a 56px single-line container and body-large input text. Multiline uses a textarea that grows natively from 3 to 10 lines, bounded by the viewport. Uses real labels, native constraints and CSS-driven floating labels.",
      },
    },
  },
});

export const Default = meta.story({
  args: { label: "Keyset name", supportingText: "Use the public name." },
});
export const Populated = Default.extend({ args: { defaultValue: "GMK Example" } });
export const Outlined = Default.extend({
  args: { variant: "outlined" },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Keyset name" });
    await userEvent.click(field);
    await userEvent.type(field, "GMK Example");
    await expect(field).toHaveValue("GMK Example");
    await expect(args.onChange).toHaveBeenCalled();
  },
});
export const OutlinedPopulated = Populated.extend({ args: { variant: "outlined" } });
export const OutlinedWithIcons = Default.extend({
  args: {
    variant: "outlined",
    leadingIcon: <MdSymbol>search</MdSymbol>,
    trailingIcon: <MdSymbol>info</MdSymbol>,
  },
});
export const OutlinedError = Default.extend({
  args: {
    variant: "outlined",
    label: "Email",
    defaultValue: "example",
    error: "Enter a full email address.",
    trailingIcon: <MdSymbol>error</MdSymbol>,
  },
});
export const OutlinedDisabled = OutlinedPopulated.extend({ args: { disabled: true } });
export const Prefix = Default.extend({
  args: {
    label: "Price",
    supportingText: undefined,
    inputMode: "decimal",
    defaultValue: "1.43",
    prefix: "$",
  },
});
export const Suffix = Default.extend({
  args: {
    label: "Weight",
    supportingText: undefined,
    inputMode: "numeric",
    defaultValue: "23",
    suffix: "lbs",
  },
});
export const EmptyWithSuffix = Suffix.extend({
  args: { defaultValue: undefined },
  play: async ({ canvas, userEvent }) => {
    // Affixes wait for the floating label, so they appear once the field is focused.
    const field = canvas.getByRole("textbox", { name: "Weight" });
    await userEvent.click(field);
    await expect(field).toHaveFocus();
    await expect(field).toHaveAccessibleDescription("lbs");
  },
});
export const WithIcons = Default.extend({
  args: {
    leadingIcon: <MdSymbol>search</MdSymbol>,
    trailingIcon: <MdSymbol>info</MdSymbol>,
  },
});
export const Error = Default.extend({
  args: {
    defaultValue: "example",
    type: "email",
    label: "Email",
    error: "Enter a full email address.",
    trailingIcon: <MdSymbol>error</MdSymbol>,
    autoComplete: "email",
  },
});
export const Disabled = Populated.extend({ args: { disabled: true } });
export const ReadOnly = Populated.extend({ args: { readOnly: true } });
export const Required = Default.extend({ args: { required: true } });
export const Placeholder = Default.extend({ args: { placeholder: "e.g. GMK Example" } });
export const Number = Default.extend({
  args: {
    label: "Quantity",
    type: "number",
    defaultValue: 0,
    supportingText: "Number of kits.",
    min: 0,
  },
});

export const Multiline = Default.extend({
  argTypes: { type: { table: { disable: true } } },
  parameters: {
    controls: {
      include: [
        "label",
        "variant",
        "supportingText",
        "error",
        "disabled",
        "readOnly",
        "required",
        "placeholder",
        "leadingIcon",
        "trailingIcon",
      ],
    },
  },
  args: {
    multiline: true,
    label: "Description",
    supportingText: "Grows with your text, up to 10 lines.",
  },
});
export const MultilinePopulated = Multiline.extend({
  args: { defaultValue: "First line\nSecond line\nThird line\nFourth line" },
});
export const MultilineOverflow = Multiline.extend({
  args: {
    defaultValue: Array.from(
      { length: 14 },
      (_, index) => `Colour sample ${index + 1}: peach and cream.`,
    ).join("\n"),
  },
});
export const MultilineWithIcons = MultilinePopulated.extend({
  args: {
    leadingIcon: <MdSymbol>notes</MdSymbol>,
    trailingIcon: <MdSymbol>info</MdSymbol>,
  },
});
export const MultilineError = Multiline.extend({
  args: { error: "Add a description before continuing.", required: true },
});
export const OutlinedMultiline = MultilineWithIcons.extend({
  args: { variant: "outlined" },
  play: async ({ args, canvas, userEvent }) => {
    const field = canvas.getByRole("textbox", { name: "Description" });
    await userEvent.clear(field);
    await userEvent.type(field, "First line{Enter}Second line");
    await expect(field).toHaveValue("First line\nSecond line");
    await expect(args.onChange).toHaveBeenCalled();
  },
});

function PasswordExample() {
  const [visible, setVisible] = useState(false);
  return (
    <TextField
      label="Password"
      type={visible ? "text" : "password"}
      autoComplete="current-password"
      supportingText="Your existing account password."
      trailingIcon={
        <IconButton
          tooltip="Show password"
          selected={visible}
          color="standard"
          icon={<MdSymbol>{visible ? "visibility_off" : "visibility"}</MdSymbol>}
          onClick={() => setVisible(!visible)}
        />
      }
    />
  );
}

export const Password = Default.extend({
  parameters: { controls: { disable: true } },
  render: () => <PasswordExample />,
});

export const Responsive = Default.extend({
  args: {
    supportingText:
      "Supporting text wraps instead of overflowing a narrow layout. Use brief, meaningful field labels.",
  },
  render: (args) => (
    <div style={{ inlineSize: "min(240px, 100%)" }}>
      <TextField {...args} style={{ inlineSize: "100%" }} />
    </div>
  ),
});

export const Connected = meta.story({
  render: () => (
    <div style={{ display: "flex", gap: "var(--text-field-connected-spacing)", inlineSize: 360 }}>
      <TextField
        label="Amount"
        inputMode="decimal"
        defaultValue="120"
        connectedEdges={["inline-end"]}
      />
      <TextField
        label="Currency"
        defaultValue="USD"
        supportingText="e.g. USD"
        connectedEdges={["inline-start"]}
      />
    </div>
  ),
});
