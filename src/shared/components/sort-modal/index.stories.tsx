import { useState } from "react";
import { expect, fn, waitFor } from "storybook/test";

import { MdSymbol } from "#/shared/components/symbol";
import preview from "#storybook/preview";

import { SortControls, SortModal } from ".";
import type { SortModalProps, SortOption } from ".";

type SortField = "name" | "created" | "relevance";

const options: ReadonlyArray<SortOption<SortField>> = [
  { value: "relevance", label: "Best match", defaultOrder: "asc" },
  {
    value: "name",
    label: "Name",
    defaultOrder: "asc",
    icon: <MdSymbol>badge</MdSymbol>,
    order: {
      asc: { label: "A-Z", icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol> },
      desc: { label: "Z-A", icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol> },
    },
  },
  {
    value: "created",
    label: "Created",
    defaultOrder: "desc",
    icon: <MdSymbol canFill={false}>person_add</MdSymbol>,
    order: {
      asc: { label: "Oldest", icon: <MdSymbol canFill={false}>history</MdSymbol> },
      desc: { label: "Newest", icon: <MdSymbol canFill={false}>update</MdSymbol> },
    },
  },
];

interface SortStoryProps extends SortModalProps<SortField> {
  inline?: boolean;
}

function SortStory({ inline = false, ...args }: SortStoryProps) {
  const [selection, setSelection] = useState({ sortBy: args.sortBy, sortDir: args.sortDir });
  const [groupBy, setGroupBy] = useState(args.grouping?.value ?? "none");
  const Controls = inline ? SortControls : SortModal;
  return (
    <Controls
      {...args}
      {...selection}
      grouping={
        args.grouping && {
          ...args.grouping,
          value: groupBy,
          onChange: (value) => {
            setGroupBy(value);
            args.grouping?.onChange(value);
          },
        }
      }
      onChange={(nextSelection) => {
        setSelection(nextSelection);
        args.onChange(nextSelection);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Sort modal",
  component: SortStory,
  args: {
    label: "Sort items",
    sortByLabel: "Sort by",
    orderLabel: "Sort order",
    options,
    sortBy: "created",
    sortDir: "desc",
    onChange: fn(),
  },
  parameters: { controls: { disable: true } },
});

export const Inline = meta.story({
  args: { inline: true },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.queryByRole("button", { name: "Sort items" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("combobox", { name: "Sort by" })).toHaveValue("Created");
    await userEvent.click(canvas.getByRole("button", { name: "Oldest" }));
    await expect(canvas.getByRole("button", { name: "Oldest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "created", sortDir: "asc" });
  },
});

export const Grouping = meta.story({
  args: {
    grouping: {
      label: "Group by",
      value: "none",
      options: [
        { value: "none", label: "None" },
        { value: "created", label: "Created month" },
      ],
      onChange: fn(),
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort items" }));
    const grouping = canvas.getByRole("combobox", { name: "Group by" });
    await expect(grouping).toHaveValue("None");
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: "Created month" }));
    await expect(grouping).toHaveValue("Created month");
    await expect(args.grouping?.onChange).toHaveBeenLastCalledWith("created");
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: "None" }));
    await expect(grouping).toHaveValue("None");
    await expect(args.grouping?.onChange).toHaveBeenLastCalledWith("none");
  },
});

export const Modified = meta.story({
  args: { modified: true },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("button", { name: "Sort items" })).toHaveAccessibleDescription(
      "Sort settings changed",
    );
  },
});

export const SortItems = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const trigger = canvas.getByRole("button", { name: "Sort items" });
    await userEvent.click(trigger);
    const field = canvas.getByRole("combobox", { name: "Sort by" });
    await waitFor(() => expect(field).toBeVisible());
    await expect(field).toHaveValue("Created");
    await expect(canvas.getByText("person_add", { exact: true })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Newest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Newest" }));
    await expect(args.onChange).not.toHaveBeenCalled();
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Name" }));
    await expect(field).toHaveValue("Name");
    await expect(canvas.getByText("badge", { exact: true })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "A-Z" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "name", sortDir: "asc" });
    await userEvent.click(canvas.getByRole("button", { name: "Z-A" }));
    await expect(canvas.getByRole("button", { name: "Z-A" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "name", sortDir: "desc" });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Created" }));
    await expect(canvas.getByText("person_add", { exact: true })).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Newest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "created", sortDir: "desc" });
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(trigger).toHaveFocus());
  },
});

export const WithoutFieldIcons = SortItems.extend({
  args: {
    options: options.map(({ value, label, defaultOrder, order }) => ({
      value,
      label,
      defaultOrder,
      order,
    })),
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort items" }));
    const field = canvas.getByRole("combobox", { name: "Sort by" });
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Name" }));
    await expect(field).toHaveValue("Name");
    await expect(canvas.getByRole("button", { name: "A-Z" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
  },
});

export const FixedOrder = meta.story({
  args: { sortBy: "relevance", sortDir: "asc" },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort items" }));
    const field = canvas.getByRole("combobox", { name: "Sort by" });
    await expect(field).toHaveValue("Best match");
    await expect(canvas.queryByRole("group", { name: "Sort order" })).not.toBeInTheDocument();
    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "Name" }));
    await expect(canvas.getByRole("button", { name: "A-Z" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onChange).toHaveBeenLastCalledWith({ sortBy: "name", sortDir: "asc" });
  },
});
