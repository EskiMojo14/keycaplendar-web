import { useState } from "react";
import { Provider } from "react-redux";
import { expect, fn } from "storybook/test";

import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { KeysetPagination } from ".";

import "#/routes/(keysets)/-components/keyset-results/index.css";

const fetchNextPage = fn(async () => {});
const meta = preview.meta({
  title: "Features/Keyset/Pagination",
  component: KeysetPagination,
  args: {
    hasNextPage: true,
    isFetching: false,
    isFetchingNextPage: false,
    isFetchNextPageError: false,
    errorUpdatedAt: 0,
    fetchNextPage,
  },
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

export const MoreResults = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Load more sets" }));
    await expect(fetchNextPage).toHaveBeenCalled();
  },
});

export const Loading = meta.story({
  args: { isFetching: true, isFetchingNextPage: true },
});

export const ErrorState = meta.story({
  args: { isFetchNextPageError: true },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(fetchNextPage).toHaveBeenCalled();
  },
});

export const Complete = meta.story({
  args: { hasNextPage: false },
  play: async ({ canvas }) => {
    await expect(canvas.queryByRole("button")).not.toBeInTheDocument();
  },
});
