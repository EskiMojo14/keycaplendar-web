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

export const All = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    const field = canvas.getByRole("combobox", { name: "Profiles" });
    await expect(field).toHaveValue("All selected");
    await userEvent.click(canvas.getByRole("button", { name: "Select no Profiles" }));
    await expect(field).toHaveValue("None selected");
    await expect(args.onChange).toHaveBeenLastCalledWith([]);
    await userEvent.click(canvas.getByRole("button", { name: "Invert Profiles selection" }));
    await expect(field).toHaveValue("All selected");
    await expect(args.onChange).toHaveBeenLastCalledWith(undefined);
  },
});

export const Selected = meta.story({ args: { value: ["KAT"] } });
export const None = meta.story({ args: { value: [] } });
