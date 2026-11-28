import { useState } from "react";
import { fn } from "storybook/test";

import { IconButton } from "#/shared/components/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { TextField } from "./index";

const meta = preview.meta({
  title: "Components/Text field",
  component: TextField,
  args: { onChange: fn() },
  argTypes: {
    label: { control: "text" },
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
    leadingIcon: { control: false },
    trailingIcon: { control: false },
  },
  parameters: {
    controls: {
      include: [
        "label",
        "type",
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
    docs: {
      description: {
        component:
          "Outlined MD3 native text field: 56px container, 4px corners, 1px resting / 2px focused outline, body-large input text and body-small floating labels/supporting text. Uses real labels, native constraints and CSS-driven floating/notched labels. Error messages replace supporting text and are associated with the input.",
      },
    },
  },
});

export const Default = meta.story({
  args: { label: "Keyset name", supportingText: "Use the public name." },
});
export const Populated = Default.extend({ args: { defaultValue: "GMK Example" } });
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
          aria-label="Show password"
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
