import { useState } from "react";
import { expect, fn } from "storybook/test";

import preview from "#storybook/preview";

import { FilterControls, type FilterControlsProps } from ".";

import "./index.css";

const options = [
  { value: "Cherry", label: "Cherry" },
  { value: "KAT", label: "KAT" },
  { value: "SA", label: "SA" },
];

function FilterStory(args: FilterControlsProps<string>) {
  const [value, setValue] = useState(args.value);
  return (
    <FilterControls
      {...args}
      value={value}
      onChange={(next) => {
        setValue(next);
        args.onChange(next);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Components/Filter controls",
  component: FilterControls,
  args: {
    label: "Profiles",
    options,
    value: undefined,
    onChange: fn(),
  },
  render: (args) => <FilterStory {...args} />,
});

/** Nothing is chosen, so there's no filter. Removing the last choice returns here. */
export const Empty = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole("combobox", { name: "Profiles" });
    const clear = canvas.getByRole("button", { name: "Clear Profiles" });
    await expect(field).toHaveValue("Any");
    await expect(clear).toBeDisabled();

    await userEvent.click(field);
    await userEvent.click(canvas.getByRole("option", { name: "KAT" }));
    await expect(args.onChange).toHaveBeenLastCalledWith(["KAT"]);
    await userEvent.click(canvas.getByRole("option", { name: "KAT" }));
    await expect(args.onChange).toHaveBeenLastCalledWith(undefined);

    // Choosing every option keeps them chosen, since it leaves out sets without a value.
    for (const { label } of options) {
      await userEvent.click(canvas.getByRole("option", { name: label }));
    }
    await userEvent.keyboard("{Escape}");
    await expect(args.onChange).toHaveBeenLastCalledWith(["Cherry", "KAT", "SA"]);
    await expect(field).toHaveValue("Cherry, KAT, +1 more");

    await userEvent.click(clear);
    await expect(args.onChange).toHaveBeenLastCalledWith(undefined);
    await expect(field).toHaveValue("Any");
    await expect(field).toHaveFocus();
    await expect(field).toHaveAttribute("aria-expanded", "false");
  },
});

export const Selected = meta.story({ args: { value: ["KAT"] } });
