import { useState } from "react";
import { fn } from "storybook/test";

import preview from "#storybook/preview";

import { FileOrUrlInput } from ".";
import type { FileOrUrlValue } from ".";

const meta = preview.meta({
  title: "Components/File or URL input",
  component: FileOrUrlInput,
  args: {
    label: "Keyset image",
    accept: "image/*",
    value: null,
    onValueChange: fn(),
  },
  argTypes: {
    value: { table: { disable: true } },
    onValueChange: { table: { disable: true } },
  },
  parameters: {
    layout: "padded",
    a11y: { test: "error" },
    controls: {
      include: ["label", "accept", "required", "disabled", "supportingText", "error", "variant"],
    },
  },
  render: function ControlledInput(args) {
    const [value, setValue] = useState<FileOrUrlValue>(args.value);
    return (
      <FileOrUrlInput
        {...args}
        value={value}
        onValueChange={(next) => {
          setValue(next);
          args.onValueChange(next);
        }}
      />
    );
  },
});

export const Default = meta.story({});

export const Url = meta.story({ args: { value: "https://example.com/keyset.png" } });
export const WithPreview = meta.story({
  args: {
    value: "https://example.com/keyset.png",
    children: <img src="/logo512.png" alt="Keyset preview" width={160} height={160} />,
  },
});
export const Required = meta.story({ args: { required: true } });
export const Outlined = meta.story({ args: { value: "", variant: "outlined" } });
export const ErrorState = meta.story({
  name: "Error",
  args: { error: "Choose an image before continuing." },
});
export const Disabled = meta.story({
  args: { disabled: true },
});
