import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import type { Collection } from "#/shared/lib/keysets/collections";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { CollectionList } from ".";

const collections: Array<Collection> = [
  {
    id: "3f1d2c58-52a4-4a0e-9d7c-0f1f5b0a6a01",
    shortId: "3f1d2c5852a44a0e",
    name: "Desk rotation",
    icon: "keyboard",
    shareToken: null,
    keysetCount: 1,
  },
  {
    id: "3f1d2c58-52a4-4a0e-9d7c-0f1f5b0a6a02",
    shortId: "9b7e41d08c3f4d12",
    name: "Purple, lilac, and lavender",
    icon: "palette",
    shareToken: "q8Zt3_Vw1nLr-X5k",
    keysetCount: 14,
  },
];

const meta = preview.meta({
  title: "Features/My Sets/Collections/List",
  component: CollectionList,
  args: {
    collections,
    onCreate: fn(),
    onEdit: fn(),
    onShare: fn(),
    onStopSharing: fn(),
    onDelete: fn(),
  },
  parameters: { controls: { include: ["collections"] } },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <Story />
        </Provider>
      );
    },
  ],
});

export const Populated = meta.story({});

export const PrivateActions = meta.story({
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Actions for Desk rotation" }));
    const share = await canvas.findByRole("menuitem", { name: "Create share link" });
    await waitFor(() => expect(share).toBeVisible());
    await expect(canvas.queryByRole("menuitem", { name: "Stop sharing" })).not.toBeInTheDocument();
    await userEvent.click(share);
    await expect(args.onShare).toHaveBeenCalledWith(collections[0]);
  },
});

export const SharedActions = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(
      canvas.getByRole("button", { name: "Actions for Purple, lilac, and lavender" }),
    );
    await waitFor(() =>
      expect(canvas.getByRole("menuitem", { name: "Stop sharing" })).toBeVisible(),
    );
  },
});

export const Empty = meta.story({
  args: { collections: [] },
  play: async ({ args, canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "New collection" }));
    await expect(args.onCreate).toHaveBeenCalledOnce();
  },
});
