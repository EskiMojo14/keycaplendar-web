import { expect, fn } from "storybook/test";

import { reviewSubjects } from "#/routes/_signed-in/manage/review/-components/story-fixtures";
import preview from "#storybook/preview";

import { ReviewIssueList } from ".";

import "./index.css";

const [lich] = reviewSubjects;
if (!lich) throw new Error("Missing review subject fixtures.");

const meta = preview.meta({
  title: "Features/Manage/Review/Issue list",
  component: ReviewIssueList,
  args: { issues: lich.issues, onDismiss: fn() },
  argTypes: { issues: { control: false }, dismissing: { table: { disable: true } } },
  render: (args) => (
    <div style={{ inlineSize: "min(400px, 100%)" }}>
      <ReviewIssueList {...args} />
    </div>
  ),
});

export default meta;

export const Default = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await expect(canvas.getByRole("heading", { level: 3, name: "Unreadable date" })).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss Unreadable date" }));
    await expect(args.onDismiss).toHaveBeenCalledWith([lich.issues[0]]);
  },
});

export const Dismissing = meta.story({
  args: { dismissing: new Set([lich.issues[0]?.id ?? 0]) },
});
