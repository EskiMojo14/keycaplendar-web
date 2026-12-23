import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect } from "storybook/test";

import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { ShippingStatistics } from ".";

import "./index.css";
import "#/routes/statistics/-components/chart-tooltip/index.css";
import "#/routes/statistics/shipping/-components/shipped-chart/index.css";
import "#/shared/components/data-table/index.css";

const origin = "https://statistics-shipping.storybook.test";
const endpoint = `${origin}/rest/v1/rpc/statistics_shipped`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const profiles = ["GMK", "PBTfans", "SA", "DCS", "ePBT", "MW", "KKB", "DSA", "KAT", "MT3", "DMK"];

/** Three years of GB ends, with most sets shipped except the latest months. */
function monthRows() {
  return Array.from({ length: 36 }, (_, index) => {
    const month = new Date(Date.UTC(2020, index, 1)).toISOString().slice(0, 10);
    const keysets = 8 + Math.round(Math.sin(index * 0.9) * 4);
    const unshipped = index > 28 ? keysets : Math.round(keysets * 0.2);
    return [
      { month, group_value: null, shipped: true, keysets: keysets - unshipped },
      { month, group_value: null, shipped: false, keysets: unshipped },
    ].filter((row) => row.keysets > 0);
  }).flat();
}

const shippedHandler = http.post<never, { p_group_by?: string }>(endpoint, async ({ request }) => {
  const { p_group_by: groupBy } = await request.json();
  if (groupBy === undefined) {
    // Two sets without a GB end, which the chart leaves out.
    return HttpResponse.json([
      ...monthRows(),
      { month: null, group_value: null, shipped: false, keysets: 2 },
    ]);
  }
  return HttpResponse.json(
    profiles.flatMap((profile, index) => [
      { month: null, group_value: profile, shipped: true, keysets: 40 - index * 3 },
      { month: null, group_value: profile, shipped: false, keysets: 2 + (index % 4) },
    ]),
  );
});

const meta = preview.meta({
  title: "Features/Statistics/Shipping",
  component: ShippingStatistics,
  args: { filters: {}, years: {}, groupBy: "profile" },
  parameters: {
    controls: { include: ["groupBy"] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "How many sets have shipped for the chosen years and filters: sets by GB-end month, split into shipped and not shipped, then a table of every group. It loads its own data, shows an empty state when no sets match, and offers a retry when loading fails. On the page, the time to ship or delay follows it.",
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
      http.post(`${origin}/rest/v1/rpc/statistics_year_bounds`, () =>
        HttpResponse.json({ first_year: 2020, last_year: 2022 }),
      ),
      shippedHandler,
    );
  },
});

/** Sets by GB-end month, with the latest months not yet shipped. */
export const Default = meta.story({
  play: async ({ canvas }) => {
    await expect(canvas.findByText(/sets, \d+% shipped/)).resolves.toBeVisible();
    await expect(canvas.getByText(/2 sets aren't shown, because their GB end/)).toBeVisible();
  },
});

/** The months as a table, newest first. */
export const MonthTable = meta.story({
  name: "Month table",
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Table" }));
    const table = await canvas.findByRole("table", { name: "Sets shipped by GB end month" });
    await expect(table).toHaveTextContent("Dec 2022");
  },
});

/** GB ends in a range without a January, so the axis names its first and last months. */
export const PartOfAYear = meta.story({
  name: "Part of a year",
  beforeEach({ msw }) {
    msw.use(
      http.post<never, { p_group_by?: string }>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy } = await request.json();
        return HttpResponse.json(
          groupBy === undefined
            ? [
                { month: "2022-02-01", group_value: null, shipped: true, keysets: 6 },
                { month: "2022-06-01", group_value: null, shipped: true, keysets: 4 },
                { month: "2022-11-01", group_value: null, shipped: false, keysets: 3 },
              ]
            : [
                { month: null, group_value: "GMK", shipped: true, keysets: 10 },
                { month: null, group_value: "GMK", shipped: false, keysets: 3 },
              ],
        );
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(canvas.findByText("Feb 2022")).resolves.toBeVisible();
    await expect(canvas.getByText("Nov 2022")).toBeVisible();
  },
});

/** No matching set has a GB end, so there are no months to chart. */
export const NoKnownEnds = meta.story({
  name: "No known GB ends",
  beforeEach({ msw }) {
    msw.use(
      http.post<never, { p_group_by?: string }>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy } = await request.json();
        return HttpResponse.json([
          {
            month: null,
            group_value: groupBy === undefined ? null : "GMK",
            shipped: false,
            keysets: 2,
          },
        ]);
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No sets with a known GB end" }),
    ).resolves.toBeVisible();
    await expect(canvas.getByText("2 sets, 0% shipped")).toBeVisible();
    await expect(
      canvas.getByRole("table", { name: "Sets shipped for each profile" }),
    ).toBeVisible();
  },
});

/** Sets match, but all of them were cancelled, so the empty state says why. */
export const AllCancelled = meta.story({
  name: "All cancelled",
  beforeEach({ msw }) {
    msw.use(
      http.post<never, { p_group_by?: string }>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy } = await request.json();
        return HttpResponse.json(
          groupBy === undefined
            ? [{ month: null, group_value: null, shipped: null, keysets: 3 }]
            : [],
        );
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No shipping statistics to show" }),
    ).resolves.toBeVisible();
    await expect(
      canvas.getByText("3 sets aren't counted, because they were cancelled."),
    ).toBeVisible();
  },
});

/** No sets match the filters. */
export const Empty = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json([])));
  },
});

/** Loading fails, and Retry loads the statistics once the service recovers. */
export const LoadError = meta.story({
  name: "Load error",
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 503 })),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const retry = await canvas.findByRole("button", { name: "Retry" });
    msw.use(shippedHandler);
    await userEvent.click(retry);
    await expect(
      canvas.findByRole("heading", { name: "Shipped by GB end" }),
    ).resolves.toBeVisible();
  },
});
