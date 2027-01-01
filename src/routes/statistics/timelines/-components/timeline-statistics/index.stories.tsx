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

import { TimelineStatistics } from ".";

import "./index.css";
import "#/routes/statistics/-components/statistics-boundary/index.css";
import "#/routes/statistics/-components/chart-tooltip/index.css";
import "#/routes/statistics/timelines/-components/timeline-breakdown/index.css";
import "#/routes/statistics/timelines/-components/timeline-heatmap/index.css";
import "#/shared/components/data-table/index.css";

const origin = "https://statistics-timelines.storybook.test";
const endpoint = `${origin}/rest/v1/rpc/statistics_timeline`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

/** Ten profiles, so the eight largest are named and the rest count as Other. */
const profiles = ["GMK", "PBTfans", "SA", "DCS", "ePBT", "MW", "KKB", "DSA", "KAT", "MT3"];
const months = Array.from({ length: 48 }, (_, index) => {
  const month = String((index % 12) + 1).padStart(2, "0");
  return `${2019 + Math.floor(index / 12)}-${month}-01`;
});
/** June 2021 has the most sets, so the table opens on it. */
const busiestMonth = "2021-06-01";

function setsFor(month: string, profileIndex: number) {
  const index = months.indexOf(month);
  const sets = Math.max(
    0,
    Math.round((10 - profileIndex) * (1 + Math.sin(index / 4 + profileIndex)) * 0.4),
  );
  return month === busiestMonth ? sets * 3 + 2 : sets;
}

interface TimelineArgs {
  p_group_by?: string;
  p_limit?: number;
  p_profiles?: Array<string>;
}

const timelineHandler = http.post<never, TimelineArgs>(endpoint, async ({ request }) => {
  const { p_group_by: groupBy, p_limit: limit, p_profiles: chosen } = await request.json();
  const shown = profiles.filter((profile) => !chosen || chosen.includes(profile));
  const rows = months.flatMap((month) =>
    shown.map((profile) => ({
      month,
      group: profile,
      keysets: setsFor(month, profiles.indexOf(profile)),
    })),
  );
  if (groupBy === undefined) {
    const totals = months.map((month) => ({
      month,
      group_value: null,
      keysets: rows.filter((row) => row.month === month).reduce((sum, row) => sum + row.keysets, 0),
    }));
    // Three launches are only known to the quarter or year.
    return HttpResponse.json([...totals, { month: null, group_value: null, keysets: 3 }]);
  }
  const named = new Set(limit === undefined ? shown : shown.slice(0, limit));
  return HttpResponse.json(
    months.flatMap((month) => {
      const inMonth = rows.filter((row) => row.month === month && row.keysets > 0);
      const other = inMonth
        .filter(({ group }) => !named.has(group))
        .reduce((sum, row) => sum + row.keysets, 0);
      return [
        ...inMonth
          .filter(({ group }) => named.has(group))
          .map(({ group, keysets }) => ({ month, group_value: group, keysets })),
        ...(other > 0 ? [{ month, group_value: null, keysets: other }] : []),
      ];
    }),
  );
});

function RefreshableStatistics(props: ComponentProps<typeof TimelineStatistics>) {
  const queryClient = useQueryClient();
  return (
    <>
      <Button onClick={() => void queryClient.invalidateQueries()}>Refresh statistics</Button>
      <TimelineStatistics {...props} />
      <SnackbarHost />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Statistics/Timelines",
  component: TimelineStatistics,
  args: { filters: {}, years: {}, groupBy: "profile", category: "gb" },
  parameters: {
    controls: { include: ["groupBy", "category"] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "Sets per month for the chosen years and filters: a heatmap of every month, then a breakdown by the chosen group as stacked bars, lines, or a table for one month. It loads its own data, shows an empty state when no sets match, and offers a retry when loading fails.",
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
          min: 2019,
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
      http.post(`${origin}/rest/v1/rpc/statistics_year_bounds`, () =>
        HttpResponse.json({ first_year: 2019, last_year: 2022 }),
      ),
      timelineHandler,
    );
  },
});

/** Group buys per month, with the eight largest profiles broken down and the rest as Other. */
export const Default = meta.story({});

/** The breakdown as one line per profile. */
export const Lines = meta.story({
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(await canvas.findByRole("button", { name: "Lines" }));
    await expect(
      canvas.getByLabelText("Group buys per month by profile, 2019–2022"),
      // The chart describes itself with an SVG <desc>, which Testing Library doesn't compute.
    ).toHaveTextContent(/Each line is a group/);
  },
});

/**
 * The table lists one month's profiles. It opens on the month with the most sets, and picking
 * another month lists that month's instead. The month shown stays while a year is being typed.
 */
export const Table = meta.story({
  play: async ({ canvas, userEvent }) => {
    const [, breakdownTable] = await canvas.findAllByRole("button", { name: "Table" });
    await userEvent.click(breakdownTable!);
    await expect(canvas.findByText(/ sets in June 2021\.$/)).resolves.toBeVisible();

    await userEvent.click(canvas.getByRole("combobox", { name: "Month" }));
    await userEvent.click(await canvas.findByRole("option", { name: "March" }));
    await expect(canvas.findByText(/ sets? in March 2021\.$/)).resolves.toBeVisible();

    const year = canvas.getByRole("textbox", { name: "Year" });
    await userEvent.type(year, "{Backspace}");
    await expect(year).toHaveValue("202");
    await expect(canvas.getByText(/ sets? in March 2021\.$/)).toBeVisible();
    await userEvent.type(year, "0");
    await expect(canvas.findByText(/ sets? in March 2020\.$/)).resolves.toBeVisible();
  },
});

/** The table's rows fail to load, which leaves the charts in place, and Retry loads them. */
export const TableLoadError = meta.story({
  name: "Table load error",
  play: async ({ canvas, userEvent, msw }) => {
    const [, breakdownTable] = await canvas.findAllByRole("button", { name: "Table" });
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 503 })),
    );
    await userEvent.click(breakdownTable!);
    const retry = await canvas.findByRole("button", { name: "Retry" });
    await expect(canvas.getByRole("heading", { name: "Group buys per month" })).toBeVisible();

    msw.use(timelineHandler);
    await userEvent.click(retry);
    await expect(canvas.findByText(/ sets in June 2021\.$/)).resolves.toBeVisible();
  },
});

/** The table's rows fail to refresh. Once dismissed, the error stays away as months are picked. */
export const TableRefreshError = meta.story({
  name: "Table refresh error",
  render: (args) => <RefreshableStatistics {...args} />,
  play: async ({ canvas, userEvent, msw }) => {
    const [, breakdownTable] = await canvas.findAllByRole("button", { name: "Table" });
    await userEvent.click(breakdownTable!);
    await canvas.findByText(/ sets in June 2021\.$/);

    msw.use(
      http.post<never, TimelineArgs>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy, p_limit: limit } = await request.clone().json();
        // Only the table asks for every group.
        if (groupBy === undefined || limit !== undefined) return undefined;
        return HttpResponse.json({ message: "Unavailable" }, { status: 503 });
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Refresh statistics" }));
    const message = "Could not refresh timeline statistics.";
    await waitFor(() => expect(canvas.getByText(message)).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Dismiss notification" }));
    await waitFor(() => expect(canvas.queryByText(message)).not.toBeInTheDocument());

    await userEvent.click(canvas.getByRole("combobox", { name: "Month" }));
    await userEvent.click(await canvas.findByRole("option", { name: "March" }));
    await expect(canvas.findByText(/ sets? in March 2021\.$/)).resolves.toBeVisible();
    await expect(canvas.queryByText(message)).not.toBeInTheDocument();
  },
});

/** Chosen profiles keep the order they were chosen in. */
export const ChosenGroups = meta.story({
  name: "Chosen groups",
  args: { filters: { profiles: ["KAT", "GMK", "MT3"] } },
});

/** More profiles chosen than the chart has colours for, so it names the largest, not the first. */
export const ManyChosenGroups = meta.story({
  name: "Many chosen groups",
  args: { filters: { profiles: profiles.toReversed() } },
  play: async ({ canvas }) => {
    const key = await canvas.findByRole("list", { name: "Key" });
    await expect(key).toHaveTextContent("GMK");
    await expect(key).toHaveTextContent("Other");
    await expect(key).not.toHaveTextContent("MT3");
  },
});

/** Answers with one month's sets in all, and the given rows when grouped. */
function monthHandler(
  month: string | null,
  keysets: number,
  groups: Array<{ group_value: string; keysets: number }>,
) {
  return http.post<never, TimelineArgs>(endpoint, async ({ request }) => {
    const { p_group_by: groupBy } = await request.json();
    return HttpResponse.json(
      groupBy === undefined
        ? [{ month, group_value: null, keysets }]
        : groups.map((group) => ({ month, ...group })),
    );
  });
}

/** A set by two designers counts for each of them, but only once in the month's total. */
export const SharedSets = meta.story({
  name: "Shared sets",
  args: { groupBy: "designer" },
  beforeEach({ msw }) {
    msw.use(
      monthHandler("2021-03-01", 1, [
        { group_value: "Biip", keysets: 1 },
        { group_value: "Oblotzky", keysets: 1 },
      ]),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const [, breakdownTable] = await canvas.findAllByRole("button", { name: "Table" });
    await userEvent.click(breakdownTable!);
    await expect(canvas.findByText("1 set in March 2021.")).resolves.toBeVisible();
    await expect(canvas.getAllByRole("cell", { name: "100%" })).toHaveLength(2);
  },
});

/** Every launch is only known to the quarter or year, so there are no months to break down. */
export const NoKnownMonths = meta.story({
  name: "No known months",
  beforeEach({ msw }) {
    msw.use(monthHandler(null, 3, [{ group_value: "GMK", keysets: 3 }]));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No sets with a known month" }),
    ).resolves.toBeVisible();
  },
});

/** Sets have months, but none has a known manufacturer to group by. */
export const NoKnownGroups = meta.story({
  name: "No known groups",
  args: { groupBy: "manufacturer" },
  beforeEach({ msw }) {
    msw.use(monthHandler("2021-03-01", 3, []));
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
    msw.use(timelineHandler);
    await userEvent.click(retry);
    await expect(
      canvas.findByRole("heading", { name: "Group buys per month" }),
    ).resolves.toBeVisible();
  },
});
