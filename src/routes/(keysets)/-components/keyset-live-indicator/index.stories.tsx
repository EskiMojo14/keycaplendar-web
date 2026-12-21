import { today } from "@internationalized/date";
import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { KeysetLiveIndicator } from ".";

function endInDays(days: number) {
  return today("UTC")
    .add({ days: days - 1 })
    .toString();
}

const meta = preview.meta({
  title: "Features/Keyset/Live indicator",
  component: KeysetLiveIndicator,
  args: { keyset: { status: "ongoing", gb_end: endInDays(21) } },
  argTypes: {
    keyset: { table: { disable: true } },
    className: { table: { disable: true } },
  },
  parameters: { a11y: { test: "error" } },
});

export const Live = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByText("Live")).toBeVisible();
    await expect(canvas.queryByRole("img", { name: "Live" })).not.toBeInTheDocument();
  },
});

export const FinalWeek = meta.story({
  args: { keyset: { status: "ongoing", gb_end: endInDays(7) } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Live" })).toBeVisible();
    await expect(canvas.getByText("7 days left")).toBeVisible();
  },
});

export const LastDay = meta.story({
  args: { keyset: { status: "ongoing", gb_end: endInDays(1) } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("img", { name: "Live" })).toBeVisible();
    await expect(canvas.getByText("1 day left")).toBeVisible();
  },
});

export const Ended = meta.story({
  args: { keyset: { status: "ongoing", gb_end: endInDays(0) } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/^Live|left$/)).not.toBeInTheDocument();
  },
});

export const NotLive = meta.story({
  args: { keyset: { status: "future", gb_end: endInDays(3) } },
  play: async ({ canvas }) => {
    await expect(canvas.queryByText(/^Live|left$/)).not.toBeInTheDocument();
  },
});
