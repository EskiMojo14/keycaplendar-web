import { expect } from "storybook/test";

import preview from "#storybook/preview";

import { ReviewBack } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Manage/Review/Back",
  component: ReviewBack,
  parameters: { controls: { disable: true } },
});

export const Queue = meta.story({
  parameters: { tanstack: { router: { route: { path: "/manage/review" } } } },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Back to Manage" })).toHaveAttribute(
      "href",
      "/manage",
    );
  },
});

/** Narrow windows show the queue link; wider ones, where the queue stays visible, Manage. */
export const OpenItem = meta.story({
  parameters: {
    tanstack: {
      router: {
        route: { path: "/manage/review/$type/$id" },
        params: { type: "keyset", id: "kat-lich" },
      },
    },
  },
  play: async ({ canvas }) => {
    const visible = [
      ...canvas.queryAllByRole("link", { name: "Back to the review queue" }),
      ...canvas.queryAllByRole("link", { name: "Back to Manage" }),
    ];
    await expect(visible).toHaveLength(1);
    for (const link of visible) await expect(link).not.toHaveAttribute("aria-current");
  },
});
