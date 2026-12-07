import { useState } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { TopAppBar } from "#/shared/components/top-app-bar";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";

import { ExploreContent, ExploreFiltersAction } from "./-explore-content";

import "./-explore.css";

const meta = preview.meta({
  title: "Features/Explore",
  component: ExploreContent,
  args: { tab: "calendar" },
  parameters: {
    layout: "fullscreen",
    controls: { include: ["tab"] },
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      return (
        <Provider store={store}>
          <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
            <TopAppBar title="KeycapLendar" actions={<ExploreFiltersAction />} />
            <Story />
          </div>
        </Provider>
      );
    },
  ],
});

export const Filters = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Sort and filter" })).toBeVisible(),
    );
    await expect(canvas.getByRole("heading", { name: /^Sort$/ })).toBeVisible();
    await expect(canvas.getByText("Sorting is coming soon.")).toBeVisible();
    await expect(canvas.getByRole("heading", { name: "Filters" })).toBeVisible();
    await expect(canvas.getByText("Filters are coming soon.")).toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Sort and filter" })).not.toBeInTheDocument(),
    );
  },
});
