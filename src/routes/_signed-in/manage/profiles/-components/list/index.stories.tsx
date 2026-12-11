import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn } from "storybook/test";

import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { ProfileList } from ".";

import "#/routes/_signed-in/manage/profiles/index.css";

function ProfileListStory(props: React.ComponentProps<typeof ProfileList>) {
  const [store] = useState(makeStore);

  return (
    <Provider store={store}>
      <ProfileList {...props} />
    </Provider>
  );
}

const meta = preview.meta({
  title: "Features/Manage/Profiles/List",
  component: ProfileList,
  render: (args) => <ProfileListStory {...args} />,
  args: {
    profiles: [
      { name: "Cherry", cherry: true, created_at: "2026-01-01T00:00:00Z", keyset_count: 2 },
      { name: "Single", cherry: false, created_at: "2026-01-01T00:00:00Z", keyset_count: 1 },
      { name: "Unused", cherry: false, created_at: "2026-01-01T00:00:00Z", keyset_count: 0 },
    ],
    onDelete: fn(),
  },
  argTypes: {
    profiles: { control: false },
    onDelete: { control: false },
  },
});

export const Profiles = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.getByRole("button", { name: "Delete Cherry" })).toBeDisabled();
    await expect(canvas.getByText("2 keysets")).toBeVisible();
    await expect(canvas.getByText("1 keyset")).toBeVisible();
    await expect(canvas.getByText("0 keysets")).toBeVisible();
    await expect(canvas.getByRole("button", { name: "Delete Single" })).toBeDisabled();
    await expect(args.onDelete).not.toHaveBeenCalled();
    await userEvent.click(canvas.getByRole("button", { name: "Delete Unused" }));
    await expect(args.onDelete).toHaveBeenCalledWith("Unused");
  },
});

export const Empty = meta.story({ args: { profiles: [] } });
