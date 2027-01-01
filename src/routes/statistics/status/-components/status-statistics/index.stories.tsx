import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import { Provider } from "react-redux";
import { expect } from "storybook/test";

import { statisticsYearBoundsOptions, type KeysetStatus } from "#/routes/statistics/-queries";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { StatusStatistics } from ".";

import "./index.css";
import "#/routes/statistics/-components/statistics-boundary/index.css";
import "#/routes/statistics/status/-components/status-bar/index.css";
import "#/shared/components/data-table/index.css";

const origin = "https://statistics-status.storybook.test";
const endpoint = `${origin}/rest/v1/rpc/statistics_status`;
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});

const groups: Record<string, Partial<Record<KeysetStatus, number>>> = {
  GMK: { ic: 58, future: 10, ongoing: 2, closed: 137, canceled: 7 },
  PBTfans: { ic: 20, future: 2, ongoing: 1, closed: 75 },
  DCS: { ic: 19, future: 3, closed: 46, canceled: 2 },
  KAT: { ic: 7, future: 2, closed: 30, canceled: 6 },
};

function statusRows(counts: Record<string, number>, group?: string) {
  const total = Object.values(counts).reduce((sum, keysets) => sum + keysets, 0);
  return Object.entries(counts).map(([status, keysets]) => ({
    status,
    keysets,
    group_value: group ?? null,
    group_keysets: group === undefined ? null : total,
  }));
}

function totals() {
  const counts: Record<string, number> = {};
  for (const group of Object.values(groups)) {
    for (const [status, keysets] of Object.entries(group)) {
      counts[status] = (counts[status] ?? 0) + keysets;
    }
  }
  return counts;
}

const statusHandler = http.post<never, { p_group_by?: string }>(endpoint, async ({ request }) => {
  const { p_group_by: groupBy } = await request.json();
  if (groupBy === undefined) return HttpResponse.json(statusRows(totals()));
  return HttpResponse.json(
    Object.entries(groups).flatMap(([group, counts]) => statusRows(counts, group)),
  );
});

const meta = preview.meta({
  title: "Features/Statistics/Status",
  component: StatusStatistics,
  args: { filters: {}, years: {}, groupBy: "profile" },
  parameters: {
    controls: { include: ["groupBy"] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "Sets by status for the chosen years and filters: a bar and a tile per status, then a sortable, paginated breakdown by the chosen group. It loads its own data, shows an empty state when no sets match, and offers a retry when loading fails.",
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
          min: 2014,
          max: 2027,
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
    msw.use(statusHandler);
  },
});

/** Every status, with profiles broken down below. */
export const Default = meta.story({});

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
    msw.use(statusHandler);
    await userEvent.click(retry);
    await expect(canvas.findByRole("heading", { name: "Sets by status" })).resolves.toBeVisible();
  },
});
