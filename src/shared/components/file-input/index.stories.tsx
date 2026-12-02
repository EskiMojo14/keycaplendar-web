import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { FileInput } from "./index";

const meta = preview.meta({
  title: "Components/File input",
  component: FileInput,
  args: {
    label: "Keyset image",
    accept: "image/*",
    supportingText: "Choose an image to add to your keyset.",
    onChange: fn(),
  },
  parameters: {
    layout: "padded",
    controls: {
      include: [
        "label",
        "size",
        "accept",
        "multiple",
        "required",
        "disabled",
        "supportingText",
        "error",
      ],
    },
  },
});

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const input = canvas.getByLabelText("Keyset image");
    const file = new File(["image"], "keyset.png", { type: "image/png" });
    await userEvent.upload(input, file);
    await expect(input).toHaveValue("C:\\fakepath\\keyset.png");
    await expect(args.onChange).toHaveBeenCalled();
  },
});

export const Small = meta.story({
  args: { size: "small" },
});

export const Large = meta.story({
  args: { size: "large" },
});

export const Density = meta.story({
  parameters: { controls: { disable: true } },
  render: (args) => (
    <div style={{ display: "flex", flexWrap: "wrap", gap: 24 }}>
      <div data-density="small" style={{ maxInlineSize: "100%" }}>
        <FileInput {...args} label="Compact image input" />
      </div>
      <div data-density="medium" style={{ maxInlineSize: "100%" }}>
        <FileInput {...args} label="Default image input" />
      </div>
      <div data-density="large" style={{ maxInlineSize: "100%" }}>
        <FileInput {...args} label="Spacious image input" />
      </div>
    </div>
  ),
});

export const Multiple = meta.story({
  args: { label: "Keyset images", multiple: true },
});

export const Required = meta.story({
  args: { required: true },
});

export const ErrorState = meta.story({
  name: "Error",
  args: { error: "Choose an image before continuing." },
});

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByLabelText("Keyset image")).toBeDisabled();
    await expect(args.onChange).not.toHaveBeenCalled();
  },
});
