import { queryOptions, QueryClientProvider, useSuspenseQuery } from "@tanstack/react-query";
import { useState } from "react";
import { expect } from "storybook/test";

import { makeQueryClient } from "#/shared/lib/query";
import preview from "#storybook/preview";

import { StatisticsBoundary } from ".";

import "./index.css";

const statisticsOptions = (load: () => Promise<string>) =>
  queryOptions({ queryKey: ["statistics-boundary"], queryFn: load });

interface StatisticsProps {
  load: () => Promise<string>;
}

function Statistics({ load }: StatisticsProps) {
  const { data } = useSuspenseQuery(statisticsOptions(load));
  return <p>{data}</p>;
}

const meta = preview.meta({
  title: "Features/Statistics/Boundary",
  component: StatisticsBoundary,
  args: {
    resetKey: "statistics",
    loading: "Loading status statistics",
    error: "Could not load status statistics",
    retry: "Retry",
    headingLevel: 2,
  },
  argTypes: {
    resetKey: { table: { disable: true } },
    children: { table: { disable: true } },
  },
  decorators: [
    (Story) => {
      const [queryClient] = useState(() => {
        const client = makeQueryClient();
        // Show failures straight away rather than after the default retries.
        client.setDefaultOptions({ queries: { retry: false } });
        return client;
      });
      return (
        <QueryClientProvider client={queryClient}>
          <Story />
        </QueryClientProvider>
      );
    },
  ],
});

export const Loading = meta.story({
  args: { children: <Statistics load={() => Promise.withResolvers<string>().promise} /> },
});

/** Loading fails, and Retry loads the statistics once the service recovers. */
export const LoadError = meta.story({
  name: "Load error",
  render: function Render(args) {
    const [load] = useState(() => {
      let attempts = 0;
      return async () => {
        attempts += 1;
        if (attempts === 1) throw new Error("Unavailable");
        return "42 sets";
      };
    });
    return (
      <StatisticsBoundary {...args}>
        <Statistics load={load} />
      </StatisticsBoundary>
    );
  },
  args: { children: null },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Retry" }));
    await expect(canvas.findByText("42 sets")).resolves.toBeVisible();
  },
});
