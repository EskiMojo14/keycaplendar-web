import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider, useQueryClient } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState, type ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, waitFor } from "storybook/test";

import { statisticsYearBoundsOptions } from "#/routes/statistics/-queries";
import { Button } from "#/shared/components/buttons/button";
import { SnackbarHost } from "#/shared/components/snackbar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { VendorStatistics } from ".";

import "./index.css";
import "#/routes/statistics/-components/statistics-boundary/index.css";
import "#/routes/statistics/-components/chart-tooltip/index.css";
import "#/routes/statistics/vendors/-components/regions-chart/index.css";
import "#/shared/components/data-table/index.css";

const origin = "https://statistics-vendors.storybook.test";
const rpc = (name: string) => `${origin}/rest/v1/rpc/${name}`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const regionNames = [
  "America",
  "Europe",
  "Oceania",
  "Global",
  "Canada",
  "United Kingdom",
  "China",
  "Asia",
  "South East Asia",
  "South Korea",
  "Japan",
  "Singapore",
  "Thailand",
  "Vietnam",
];

const regions = regionNames.map((region, index) => ({
  region,
  keysets: 1200 - index * 85,
  vendors: 90 - index * 6,
}));

const vendors = Array.from({ length: 24 }, (_, index) => ({
  vendor: `Vendor ${String.fromCharCode(65 + index)}`,
  keysets: 700 - index * 28,
  regions: 1 + (index % 5),
}));

/** One vendor count per set, which tells the page that sets match. */
const perSet = [
  {
    group_value: null,
    durations: Array.from({ length: 40 }, (_, index) => Math.floor(index / 5)),
    unmeasured: 0,
  },
];

const handlers = [
  http.post(rpc("statistics_durations"), () => HttpResponse.json(perSet)),
  http.post(rpc("statistics_regions"), () => HttpResponse.json(regions)),
  http.post(rpc("statistics_vendors"), () => HttpResponse.json(vendors)),
];

function RefreshableStatistics(props: ComponentProps<typeof VendorStatistics>) {
  const queryClient = useQueryClient();
  return (
    <>
      <Button onClick={() => void queryClient.invalidateQueries()}>Refresh statistics</Button>
      <VendorStatistics {...props} />
      <SnackbarHost />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Statistics/Vendors",
  component: VendorStatistics,
  args: { filters: {}, years: {} },
  parameters: {
    controls: { include: [] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "Where the chosen sets are listed: sets and vendors per listing region, then every vendor's sets and regions. It loads its own data, shows an empty state when no sets match, and offers a retry when loading fails. On the page, vendors per set comes first.",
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
          max: 2022,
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
    msw.use(
      http.post(rpc("statistics_year_bounds"), () =>
        HttpResponse.json({ first_year: 2020, last_year: 2022 }),
      ),
      ...handlers,
    );
  },
});

/** The regions with the most sets as bars, and every vendor in a table. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(
      canvas.findByText(/The chart shows the 12 regions with the most sets/),
    ).resolves.toBeVisible();
    await expect(
      canvas.getByRole("table", { name: /listing regions for each vendor/ }),
    ).toBeVisible();
  },
});

/** Every region in a table, including those past the chart's limit. */
export const RegionTable = meta.story({
  name: "Region table",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Table" }));
    const table = await canvas.findByRole("table", { name: "Sets and vendors per listing region" });
    await expect(table).toHaveTextContent("America");
  },
});

/** No sets match the filters. */
export const Empty = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(rpc("statistics_durations"), () => HttpResponse.json([])),
      http.post(rpc("statistics_regions"), () => HttpResponse.json([])),
      http.post(rpc("statistics_vendors"), () => HttpResponse.json([])),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.findByText("No sets match these filters")).resolves.toBeVisible();
  },
});

/** Checking again for matching sets fails, so Retry is offered beside the empty state. */
export const EmptyRefreshError = meta.story({
  name: "Empty refresh error",
  render: (args) => <RefreshableStatistics {...args} />,
  beforeEach({ msw }) {
    msw.use(
      http.post(rpc("statistics_durations"), () => HttpResponse.json([])),
      http.post(rpc("statistics_regions"), () => HttpResponse.json([])),
      http.post(rpc("statistics_vendors"), () => HttpResponse.json([])),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    await canvas.findByText("No sets match these filters");
    msw.use(
      http.post(rpc("statistics_durations"), () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
      ),
      ...handlers,
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh statistics" }));
    await waitFor(() =>
      expect(canvas.getByText("Could not refresh vendor statistics.")).toBeVisible(),
    );

    msw.use(...handlers);
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(canvas.findByRole("heading", { name: "Listing regions" })).resolves.toBeVisible();
  },
});

/** Loading fails, and Retry loads the statistics once the service recovers. */
export const LoadError = meta.story({
  name: "Load error",
  beforeEach({ msw }) {
    msw.use(
      http.post(rpc("statistics_regions"), () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const retry = await canvas.findByRole("button", { name: "Retry" });
    msw.use(...handlers);
    await userEvent.click(retry);
    await expect(canvas.findByRole("heading", { name: "Listing regions" })).resolves.toBeVisible();
  },
});
