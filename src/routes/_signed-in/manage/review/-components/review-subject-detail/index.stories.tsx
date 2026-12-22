import { expect, fn } from "storybook/test";

import { reviewSubjects } from "#/routes/_signed-in/manage/review/-components/story-fixtures";
import preview from "#storybook/preview";

import { ReviewSubjectDetail } from ".";

import "#/routes/_signed-in/manage/review/-components/review-issue-list/index.css";
import "./index.css";

const [lich, , , novelKeys, oblotzky] = reviewSubjects;
if (!lich || !novelKeys || !oblotzky) throw new Error("Missing review subject fixtures.");

const meta = preview.meta({
  title: "Features/Manage/Review/Subject detail",
  component: ReviewSubjectDetail,
  args: { subject: lich, onDismiss: fn() },
  argTypes: { subject: { control: false }, dismissing: { table: { disable: true } } },
  parameters: { tanstack: { router: { route: { path: "/manage/review" } } } },
  render: (args) => (
    <div style={{ inlineSize: "min(640px, 100%)" }}>
      <ReviewSubjectDetail {...args} />
    </div>
  ),
});

export const Keyset = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("heading", { level: 2, name: "KAT Lich" })).toBeVisible();
    await expect(canvas.getByRole("heading", { level: 3, name: "Unreadable date" })).toBeVisible();
    await expect(canvas.getByRole("link", { name: "Edit keyset" })).toHaveAttribute(
      "href",
      "/manage/keysets/edit/kat-lich?issues=true",
    );
  },
});

export const Dismiss = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss Unreadable date" }));
    await expect(args.onDismiss).toHaveBeenCalledWith([lich.issues[0]]);
  },
});

export const DismissAll = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss all" }));
    await expect(args.onDismiss).toHaveBeenCalledWith(lich.issues);
  },
});

export const Dismissing = meta.story({
  args: { dismissing: new Set([1]) },
});

export const Vendor = meta.story({
  args: { subject: novelKeys },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Open vendors" })).toHaveAttribute(
      "href",
      "/manage/data/vendors?query=NovelKeys",
    );
  },
});

export const Designer = meta.story({
  args: { subject: oblotzky },
  play: async ({ canvas }) => {
    await expect(canvas.getByRole("link", { name: "Open designers" })).toHaveAttribute(
      "href",
      "/manage/data/designers?query=Oblotzky",
    );
  },
});
