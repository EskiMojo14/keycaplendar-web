import { expect } from "storybook/test";

import { reviewSubjects } from "#/routes/_signed-in/manage/review/-components/story-fixtures";
import preview from "#storybook/preview";

import { ReviewSubjectList } from ".";

import "./index.css";

const meta = preview.meta({
  title: "Features/Manage/Review/Subject list",
  component: ReviewSubjectList,
  args: { subjects: reviewSubjects },
  argTypes: { subjects: { control: false } },
  parameters: { tanstack: { router: { route: { path: "/manage/review" } } } },
  render: (args) => (
    <div style={{ inlineSize: "min(420px, 100%)" }}>
      <ReviewSubjectList {...args} />
    </div>
  ),
});

export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).not.toHaveAttribute(
      "aria-current",
    );
  },
});

export const Selected = meta.story({
  parameters: {
    tanstack: {
      router: {
        route: { path: "/manage/review/$type/$id" },
        params: { type: "keyset", id: "kat-lich" },
      },
    },
  },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "KAT Lich" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await expect(canvas.getByRole("link", { name: "WS Mizu" })).not.toHaveAttribute("aria-current");
  },
});
