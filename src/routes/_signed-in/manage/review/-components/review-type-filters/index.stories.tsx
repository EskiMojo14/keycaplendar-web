import { useState } from "react";
import { expect, fn } from "storybook/test";

import type { ReviewSubjectKind } from "#/routes/_signed-in/manage/review/-query";
import preview from "#storybook/preview";

import { ReviewTypeFilterChips, type ReviewTypeFilterChipsProps } from ".";

import "./index.css";

function ControlledFilters({ onToggle }: Pick<ReviewTypeFilterChipsProps, "onToggle">) {
  const [selected, setSelected] = useState<Array<ReviewSubjectKind>>([]);
  return (
    <ReviewTypeFilterChips
      selected={selected}
      onToggle={(type) => {
        setSelected((previous) =>
          previous.includes(type)
            ? previous.filter((current) => current !== type)
            : [...previous, type],
        );
        onToggle(type);
      }}
    />
  );
}

const meta = preview.meta({
  title: "Features/Manage/Review/Type filters",
  component: ReviewTypeFilterChips,
  args: { onToggle: fn() },
  argTypes: { selected: { table: { disable: true } } },
  render: (args) => <ControlledFilters onToggle={args.onToggle} />,
});

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    const vendors = canvas.getByRole("button", { name: "Vendors" });
    await expect(vendors).toHaveAttribute("aria-pressed", "false");
    await userEvent.click(vendors);
    await expect(args.onToggle).toHaveBeenCalledWith("vendor");
    await expect(vendors).toHaveAttribute("aria-pressed", "true");
  },
});
