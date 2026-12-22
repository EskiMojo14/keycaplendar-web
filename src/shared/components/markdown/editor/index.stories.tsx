import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import preview from "#storybook/preview";

import { MarkdownEditor } from ".";

const sample = `# A little colour for your desk

Meet **Peach**, a soft pastel keyset with *plenty of personality*.

## In the box

- Base kit
- Novelties
- A splash of ~~beige~~ grey

> Make yourself at home.

| Kit | Colour |
| --- | --- |
| Base | Peach |
| Accents | Cream |

- [x] Choose your colours
- [ ] Find your favourite board

Read the [Markdown guide](https://www.markdownguide.org/).

\`\`\`css
.keycap { color: peachpuff; }
\`\`\`
`;

const meta = preview.meta({
  title: "Components/Markdown/Editor",
  component: MarkdownEditor,
  args: {
    label: "Description",
    value: sample,
    onValueChange: fn(),
  },
  argTypes: {
    variant: { control: "inline-radio", options: ["outlined", "filled"] },
    value: { table: { disable: true } },
    onValueChange: { table: { disable: true } },
  },
  parameters: {
    a11y: { test: "error" },
    controls: {
      include: [
        "label",
        "variant",
        "supportingText",
        "error",
        "disabled",
        "readOnly",
        "placeholder",
      ],
    },
  },
  render: function ControlledEditor(args) {
    const [value, setValue] = useState(args.value);
    return (
      <MarkdownEditor
        {...args}
        value={value}
        onValueChange={(nextValue) => {
          setValue(nextValue);
          args.onValueChange?.(nextValue);
        }}
      />
    );
  },
});

export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole("textbox", { name: /^Description$/ });
    const label = canvas.getByText("Description", { selector: "label" });
    await userEvent.click(label);
    await expect(field).toHaveFocus();
    await userEvent.clear(field);
    await userEvent.type(field, "## My favourite colours");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("## My favourite colours");
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await expect(label).toBeVisible();
    const heading = await canvas.findByRole("heading", { name: "My favourite colours" });
    await expect(heading).toBeVisible();
    await userEvent.click(canvas.getByRole("tab", { name: "Edit" }));
    await canvas.findByRole("textbox", { name: "Description" });
    await expect(field).toHaveValue("## My favourite colours");
  },
});

export const FormattingToolbar = meta.story({
  args: { value: "" },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByRole("button", { name: "Insert image" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Bold" }));
    const field = canvas.getByRole("textbox", { name: "Description" });
    await expect(field).toHaveFocus();
    await userEvent.keyboard("Peach");
    await expect(field).toHaveValue("**Peach**");
    await expect(args.onValueChange).toHaveBeenLastCalledWith("**Peach**");
    await userEvent.click(canvas.getByRole("button", { name: "Heading" }));
    await userEvent.click(await canvas.findByRole("menuitem", { name: "Heading 2" }));
    await expect(field).toHaveValue("## **Peach**");
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await canvas.findByRole("tabpanel", { name: "Preview" });
    await expect(canvas.getByRole("heading", { level: 2, name: "Peach" })).toBeVisible();
  },
});
export const Outlined = Default.extend({ args: { variant: "outlined" } });

export const Required = meta.story({
  args: { required: true },
  play: async ({ canvas, userEvent }) => {
    const label = canvas.getByText("Description", { selector: "label" });
    const field = canvas.getByRole("textbox", { name: /^Description$/ });
    await expect(label).toHaveTextContent("Description *");
    await expect(field).toBeRequired();
    await userEvent.click(label);
    await expect(field).toHaveFocus();
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await expect(label).toBeVisible();
  },
});

export const Preview = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    const heading = await canvas.findByRole("heading", { name: "A little colour for your desk" });
    await expect(heading).toBeVisible();
    await expect(
      canvas.getByText("Markdown supported: **bold**, *italic*, lists, links, and tables."),
    ).not.toBeVisible();
    await expect(canvas.getByRole("table")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Markdown guide" })).toBeVisible();
  },
});

export const Empty = meta.story({
  args: { value: "" },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await canvas.findByRole("tabpanel", { name: "Preview" });
    await expect(canvas.getByRole("heading", { name: "Nothing to preview yet" })).toBeVisible();
    await expect(canvas.getByText("Add a little something in Edit.")).toBeVisible();
  },
});

export const Disabled = meta.story({
  args: { disabled: true },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("textbox", { name: "Description" })).toBeDisabled();
    await expect(canvas.getByRole("button", { name: "Bold" })).toHaveAttribute(
      "aria-disabled",
      "true",
    );
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    const table = await canvas.findByRole("table");
    await expect(table).toBeVisible();
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});

export const ReadOnly = meta.story({
  args: { readOnly: true },
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole("textbox", { name: "Description" });
    await userEvent.click(field);
    await userEvent.type(field, "Not editable");
    await expect(field).toHaveValue(sample);
    await expect(args.onValueChange).not.toHaveBeenCalled();
  },
});

export const ErrorState = meta.story({
  name: "Error",
  args: { value: "", error: "Add a description before continuing." },
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.getByRole("textbox", { name: "Description" })).toBeInvalid();
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    await canvas.findByRole("tabpanel", { name: "Preview" });
    const error = canvas.getByText("Add a description before continuing.");
    await expect(error).not.toBeVisible();
    await userEvent.click(canvas.getByRole("tab", { name: "Edit" }));
    await canvas.findByRole("tabpanel", { name: "Edit" });
    await expect(error).toBeVisible();
  },
});

export const Narrow = Preview.extend({
  decorators: [
    (Story) => (
      <div style={{ maxWidth: 320 }}>
        <Story />
      </div>
    ),
  ],
});

export const ConstrainedHeight = meta.story({
  decorators: [
    (Story) => (
      <div style={{ blockSize: 320 }}>
        <Story />
      </div>
    ),
  ],
  play: async ({ canvas, canvasElement, userEvent }) => {
    await userEvent.click(canvas.getByRole("tab", { name: "Preview" }));
    const panel = await canvas.findByRole("tabpanel", { name: "Preview" });
    await canvas.findByRole("heading", { name: "A little colour for your desk" });
    const container = canvasElement.querySelector(".markdown-editor")?.parentElement;
    await waitFor(async () => {
      await expect(panel.scrollHeight).toBeGreaterThan(panel.clientHeight);
      await expect(panel.scrollWidth).toBeLessThanOrEqual(panel.clientWidth);
      await expect(panel.getBoundingClientRect().bottom).toBeLessThanOrEqual(
        container?.getBoundingClientRect().bottom ?? 0,
      );
    });
    panel.scrollTop = panel.scrollHeight;
    await expect(panel.scrollTop).toBeGreaterThan(0);
  },
});
