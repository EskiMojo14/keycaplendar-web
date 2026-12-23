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

import { DurationStatistics } from ".";

import "./index.css";
import "#/routes/statistics/-components/chart-tooltip/index.css";
import "#/routes/statistics/-components/duration-box-plot/index.css";
import "#/routes/statistics/-components/duration-histogram/index.css";
import "#/shared/components/data-table/index.css";

const origin = "https://statistics-duration.storybook.test";
const endpoint = `${origin}/rest/v1/rpc/statistics_durations`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/** Twelve profiles, so the box plot shows the ten largest and the table lists them all. */
const profiles = [
  "GMK",
  "PBTfans",
  "SA",
  "DCS",
  "ePBT",
  "MW",
  "KKB",
  "DSA",
  "KAT",
  "MT3",
  "DMK",
  "CRP",
];

interface DurationArgs {
  p_measure: "gb" | "ic" | "ship" | "delay";
  p_group_by?: string;
  p_profiles?: Array<string>;
}

/**
 * Each profile's sets, fewer for smaller profiles, with lengths spread around a typical month.
 * Delays can be negative, for sets that shipped early.
 */
function profileSets(measure: DurationArgs["p_measure"], profileIndex: number) {
  return Array.from({ length: 30 - profileIndex * 2 }, (_, index) => {
    const spread = Math.round(Math.sin(index * 1.7 + profileIndex) * (measure === "gb" ? 9 : 3));
    const typical = measure === "gb" ? 28 + profileIndex : 3 + (profileIndex % 4);
    return measure === "delay" ? typical - 3 + spread : Math.max(0, typical + spread);
  });
}

const durationHandler = http.post<never, DurationArgs>(endpoint, async ({ request }) => {
  const { p_measure: measure, p_group_by: groupBy, p_profiles: chosen } = await request.json();
  const rows = profiles
    .filter((profile) => !chosen || chosen.includes(profile))
    .flatMap((profile) =>
      profileSets(measure, profiles.indexOf(profile)).map((duration, index) => ({
        keyset_id: `${profile}-${index}`,
        group_value: groupBy === undefined ? null : profile,
        duration,
      })),
    );
  // One very long set, and two that can't be measured.
  const extra = [
    { keyset_id: "GMK-long", group_value: groupBy === undefined ? null : "GMK", duration: 240 },
    { keyset_id: "GMK-quarter", group_value: groupBy === undefined ? null : "GMK", duration: null },
    { keyset_id: "SA-quarter", group_value: groupBy === undefined ? null : "SA", duration: null },
  ];
  return HttpResponse.json([...rows, ...(chosen ? [] : extra)]);
});

const meta = preview.meta({
  title: "Features/Statistics/Duration",
  component: DurationStatistics,
  args: { filters: {}, years: {}, groupBy: "profile", measure: "gb" },
  argTypes: { measure: { control: "select", options: ["gb", "ic", "ship", "delay"] } },
  parameters: {
    controls: { include: ["groupBy", "measure"] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "How long sets took for the chosen years and filters, as GB length in days or, in months, IC to GB, time to ship or delay: a histogram with averages, then a box plot of the largest groups and a table of every group. It loads its own data, shows an empty state when no sets match, and offers a retry when loading fails.",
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
        HttpResponse.json({ first_year: 2019, last_year: 2022 }),
      ),
      durationHandler,
    );
  },
});

/** GB lengths, with the one very long GB in the final bar and at the box plot's edge. */
export const Default = meta.story({});

/** Months from IC to GB launch. */
export const InterestCheckToGroupBuy = meta.story({
  name: "IC to GB",
  args: { measure: "ic" },
});

/** The box plot shows the ten largest profiles, and the table lists all twelve. */
export const Table = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(
      canvas.findByText(/The chart shows the 10 profiles with the most sets/),
    ).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Table" }));
    const table = await canvas.findByRole("table", { name: "GB length for each profile" });
    await userEvent.click(canvas.getByRole("button", { name: "Next page" }));
    await expect(table).toHaveTextContent("CRP");
  },
});

/** With more profiles chosen than the box plot fits, it shows the largest, not the first chosen. */
export const LargestChosenGroups = meta.story({
  name: "Largest chosen groups",
  args: { filters: { profiles: profiles.toReversed() } },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByText(/The chart shows the 10 profiles with the most sets/),
    ).resolves.toBeVisible();
    const chart = canvas.getByRole("img", { name: /^GB length by profile, / });
    await expect(chart).toHaveTextContent("GMK");
    await expect(chart).not.toHaveTextContent("CRP");
  },
});

/** Chosen profiles appear in the box plot in the order they were chosen. */
export const ChosenGroups = meta.story({
  name: "Chosen groups",
  args: { filters: { profiles: ["KAT", "GMK", "MT3"] } },
});

/** With more than ten chosen profiles, the box plot shows the first ten chosen, not the largest. */
export const ManyChosenGroups = meta.story({
  name: "Many chosen groups",
  args: { filters: { profiles: profiles.toReversed() } },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByText(/The chart shows up to 10 of the chosen profiles/),
    ).resolves.toBeVisible();
  },
});

/** Every GB ran for between 8 and 13 days, so no length is a whole number of weeks. */
export const NarrowRange = meta.story({
  name: "Narrow range",
  beforeEach({ msw }) {
    msw.use(
      http.post<never, DurationArgs>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy } = await request.json();
        return HttpResponse.json(
          [8, 9, 10, 10, 11, 13].map((duration, index) => ({
            keyset_id: `set-${index}`,
            group_value: groupBy === undefined ? null : "GMK",
            duration,
          })),
        );
      }),
    );
  },
  play: async ({ canvas }) => {
    const chart = await canvas.findByRole("img", { name: /^GB length, / });
    await expect(chart).toHaveTextContent("13");
  },
});

/** Months from the original ETA to shipping, including sets that shipped early. */
export const Delay = meta.story({
  args: { measure: "delay" },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByText(/Below zero, a set shipped, or is now expected, earlier/),
    ).resolves.toBeVisible();
  },
});

/** Sets match, but none can be measured, so the empty state says why. */
export const NoneMeasured = meta.story({
  name: "None measured",
  args: { measure: "delay" },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () =>
        HttpResponse.json([
          { keyset_id: "a", group_value: null, duration: null },
          { keyset_id: "b", group_value: null, duration: null },
        ]),
      ),
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No delays to show" }),
    ).resolves.toBeVisible();
    await expect(canvas.getByText(/2 sets aren't shown/)).toBeVisible();
  },
});

/** Sets have GB lengths, but none has a known manufacturer to group by. */
export const NoKnownGroups = meta.story({
  name: "No known groups",
  args: { groupBy: "manufacturer" },
  beforeEach({ msw }) {
    msw.use(
      http.post<never, DurationArgs>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy } = await request.json();
        return HttpResponse.json(
          groupBy === undefined
            ? [28, 30, 31].map((duration) => ({
                keyset_id: `set-${duration}`,
                group_value: null,
                duration,
              }))
            : [],
        );
      }),
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No sets with a known manufacturer" }),
    ).resolves.toBeVisible();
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
    msw.use(durationHandler);
    await userEvent.click(retry);
    await expect(canvas.findByRole("heading", { name: "GB length" })).resolves.toBeVisible();
  },
});
