import { useRef, useState } from "react";
import { expect, fn } from "storybook/test";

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

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const file = new File(["image"], "keyset.png", { type: "image/png" });
    await userEvent.upload(
      canvas.getByLabelText("Keyset image", { selector: 'input[type="file"]' }),
      file,
    );
    await expect(args.onValueChange).toHaveBeenLastCalledWith(file);
    await userEvent.click(canvas.getByRole("button", { name: "URL" }));
    await expect(canvas.getByRole("button", { name: "URL" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onValueChange).toHaveBeenLastCalledWith(file);
    const url = canvas.getByRole("textbox", { name: "Keyset image" });
    await userEvent.type(url, "https://example.com/keyset.png");
    await expect(url).toHaveValue("https://example.com/keyset.png");
    await userEvent.click(canvas.getByRole("button", { name: "File" }));
    await expect(args.onValueChange).toHaveBeenLastCalledWith("https://example.com/keyset.png");
    await expect(
      canvas.getByLabelText("Keyset image", { selector: 'input[type="file"]' }),
    ).toHaveValue("");
    await userEvent.click(canvas.getByRole("button", { name: "URL" }));
    await expect(url).toHaveValue("https://example.com/keyset.png");
  },
});

export const Url = meta.story({ args: { value: "https://example.com/keyset.png" } });
export const WithPreview = meta.story({
  args: {
    value: "https://example.com/keyset.png",
    children: <img src="/logo512.png" alt="Keyset preview" width={160} height={160} />,
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Keyset preview" })).toBeVisible();
    await expect(canvas.getByRole("textbox", { name: "Keyset image" })).toHaveValue(
      "https://example.com/keyset.png",
    );
  },
});
export const Required = meta.story({ args: { required: true } });
export const ValidateRetainedSource = meta.story({
  args: { value: "not a URL", error: "Enter a valid URL." },
  render: function ValidateRetainedSource(args) {
    const input = useRef<HTMLInputElement>(null);
    return (
      <form
        noValidate
        onSubmit={(event) => {
          event.preventDefault();
          input.current?.focus();
        }}
      >
        <FileOrUrlInput {...args} ref={input} />
        <button type="submit">Save image</button>
      </form>
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "File" }));
    await userEvent.click(canvas.getByRole("button", { name: "Save image" }));
    const url = canvas.getByRole("textbox", { name: "Keyset image" });
    await expect(url).toBeVisible();
    await expect(url).toHaveFocus();
    await expect(url).toHaveAccessibleDescription("Enter a valid URL.");
  },
});
export const Outlined = meta.story({ args: { value: "", variant: "outlined" } });
export const ErrorState = meta.story({
  name: "Error",
  args: { error: "Choose an image before continuing." },
});
export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas, args }) => {
    await expect(canvas.getByRole("button", { name: "URL" })).toBeDisabled();
    await expect(
      canvas.getByLabelText("Keyset image", { selector: 'input[type="file"]' }),
    ).toBeDisabled();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});
