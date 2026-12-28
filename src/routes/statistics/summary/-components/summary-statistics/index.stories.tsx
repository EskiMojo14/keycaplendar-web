import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect } from "storybook/test";

import { statisticsYearBoundsOptions } from "#/routes/statistics/-queries";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { SummaryStatistics } from ".";

import "./index.css";
import "#/routes/statistics/-components/chart-tooltip/index.css";
import "#/routes/statistics/-components/duration-histogram/index.css";
import "#/routes/statistics/status/-components/status-bar/index.css";
import "#/routes/statistics/summary/-components/summary-months/index.css";

const origin = "https://statistics-summary.storybook.test";
const rpc = (name: string) => `${origin}/rest/v1/rpc/${name}`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const statusCounts = { ic: 104, future: 17, ongoing: 3, closed: 288, canceled: 15 };

/** Four years of launches, busiest in the second. */
const months = Array.from({ length: 48 }, (_, index) => ({
  month: new Date(Date.UTC(2020, index, 1)).toISOString().slice(0, 10),
  group_value: null,
  keysets: Math.max(0, Math.round(9 + Math.sin(index / 5) * 6)),
}));

/** Durations in each measure's unit, spread like the catalogue's. */
const durations: Record<string, Array<number>> = {
  gb: [14, 21, 21, 28, 28, 28, 30, 30, 31, 35, 42, 45, 60],
  ship: [3, 4, 5, 6, 6, 7, 8, 8, 9, 11, 14, 18, 26],
  delay: [-1, 0, 1, 2, 2, 3, 5],
};

function durationRows(measure: string) {
  return (durations[measure] ?? []).map((duration, index) => ({
    keyset_id: `${measure}-${index}`,
    group_value: null,
    duration,
  }));
}

const handlers = [
  http.post(rpc("statistics_status"), () =>
    HttpResponse.json(
      Object.entries(statusCounts).map(([status, keysets]) => ({
        status,
        keysets,
        group_value: null,
        group_keysets: null,
      })),
    ),
  ),
  http.post(rpc("statistics_shipped"), () =>
    HttpResponse.json([
      { month: "2022-01-01", group_value: null, shipped: true, keysets: 240 },
      { month: "2023-01-01", group_value: null, shipped: false, keysets: 48 },
      // Sets without a GB end, which the shipped share leaves out.
      { month: null, group_value: null, shipped: false, keysets: 57 },
    ]),
  ),
  http.post(rpc("statistics_timeline"), () => HttpResponse.json(months)),
  http.post<never, { p_measure: string }>(rpc("statistics_durations"), async ({ request }) => {
    const { p_measure: measure } = await request.json();
    return HttpResponse.json(durationRows(measure));
  }),
];

const meta = preview.meta({
  title: "Features/Statistics/Summary",
  component: SummaryStatistics,
  args: { filters: {}, years: {} },
  parameters: {
    controls: { include: [] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "Headline figures for the chosen years and filters, then compact status, monthly and time-to-ship charts, each linking to its view with the same filters. It loads its own data, shows an empty state when no sets match, and offers a retry when loading fails.",
      },
    },
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      const [queryClient] = useState(() => {
        const client = makeQueryClient();
        // Show failures straight away rather than after the default retries.
        client.setDefaultOptions({
          queries: { ...client.getDefaultOptions().queries, retry: false },
        });
        // Every story needs the years first, so only the statistics themselves are left to load.
        client.setQueryData(statisticsYearBoundsOptions(supabase).queryKey, {
          min: 2020,
          max: 2023,
        });
        return client;
      });
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <Story />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
  beforeEach({ msw }) {
    msw.use(...handlers);
  },
});

/** Every figure and chart, with links to the views behind them. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.findByRole("heading", { name: "Overview" })).resolves.toBeVisible();
    await expect(canvas.getByText("83%")).toBeVisible();
    await expect(canvas.getByText("Of 288 sets with a GB end")).toBeVisible();
    await expect(canvas.getByText("30 days")).toBeVisible();
    await expect(canvas.getByRole("link", { name: "See Shipping" })).toHaveAttribute(
      "href",
      expect.stringContaining("/statistics/shipping"),
    );
    await expect(canvas.getByRole("img", { name: /^Time to ship, / })).toHaveTextContent(
      "Median: 8 months",
    );
  },
});

/** Half the sets shipped within two months and half took three or more, so the median's line falls between bars. */
export const MedianBetweenBars = meta.story({
  name: "Median between bars",
  beforeEach({ msw }) {
    msw.use(
      http.post<never, { p_measure: string }>(rpc("statistics_durations"), async ({ request }) => {
        const { p_measure: measure } = await request.json();
        return HttpResponse.json(
          measure === "ship"
            ? [0, 1, 2, 2, 3, 3, 4, 6].map((duration, index) => ({
                keyset_id: `ship-${index}`,
                group_value: null,
                duration,
              }))
            : durationRows(measure),
        );
      }),
    );
  },
  play: async ({ canvas }) => {
    const chart = await canvas.findByRole("img", { name: /^Time to ship, / });
    await expect(chart).toHaveTextContent("Median: 2.5 months");
  },
});

/** No set has an original ETA, so the median delay is left out. */
export const NoDelays = meta.story({
  name: "No delays",
  beforeEach({ msw }) {
    msw.use(
      http.post<never, { p_measure: string }>(rpc("statistics_durations"), async ({ request }) => {
        const { p_measure: measure } = await request.json();
        return HttpResponse.json(measure === "delay" ? [] : durationRows(measure));
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.findByText("Median GB length")).resolves.toBeVisible();
    await expect(canvas.queryByText("Median delay")).not.toBeInTheDocument();
  },
});

/** The filtered sets all launched in one month, while the monthly chart keeps the catalogue's range. */
export const OneMonth = meta.story({
  name: "One month",
  args: { filters: { profiles: ["Cherry"] } },
  beforeEach({ msw }) {
    msw.use(
      http.post<never, { p_profiles?: Array<string> }>(
        rpc("statistics_timeline"),
        async ({ request }) => {
          const { p_profiles: profiles } = await request.json();
          return HttpResponse.json(
            profiles ? [{ month: "2023-03-01", group_value: null, keysets: 1 }] : months,
          );
        },
      ),
    );
  },
});

/** No sets match the filters. */
export const Empty = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(rpc("statistics_status"), () => HttpResponse.json([])));
  },
});

/** Loading fails, and Retry loads the summary once the service recovers. */
export const LoadError = meta.story({
  name: "Load error",
  beforeEach({ msw }) {
    msw.use(
      http.post(rpc("statistics_status"), () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const retry = await canvas.findByRole("button", { name: "Retry" });
    msw.use(...handlers);
    await userEvent.click(retry);
    await expect(canvas.findByRole("heading", { name: "Overview" })).resolves.toBeVisible();
  },
});
