import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { http, HttpResponse } from "msw";
import { useState } from "react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import { StatisticsFiltersAction } from "#/routes/statistics/-components/statistics-filters-action";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import type { Database } from "#types/supabase";

import { StatisticsFilterSheet } from ".";

import "./index.css";
import "#/routes/(keysets)/-components/catalogue-filter/index.css";
import "#/shared/components/filter-controls/index.css";

const origin = "https://statistics-filters.storybook.test";
const supabase = createClient<Database>(origin, "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const bounds = { first_year: 2014, last_year: 2027 };
// Thumb names also include the slider's label until #179 is fixed, so match their start.

type SheetProps = ComponentProps<typeof StatisticsFilterSheet>;

/** Keeps the sheet's choices in state, as the statistics route keeps them in the URL. */
function FilterSheetStory(args: SheetProps) {
  const [years, setYears] = useState(args.years);
  const [choice, setChoice] = useState(args.choice);
  const [groupBy, setGroupBy] = useState(args.groupBy);
  const [filters, setFilters] = useState(args.filters);
  const modified =
    years.from !== undefined ||
    years.to !== undefined ||
    groupBy !== "profile" ||
    Object.values(filters).some((value) => value !== undefined);
  return (
    <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
      <TopAppBar title="Statistics" actions={<StatisticsFiltersAction modified={modified} />} />
      <div style={{ display: "flex", flex: 1 }}>
        <main style={{ flex: 1 }} />
        <StatisticsFilterSheet
          {...args}
          years={years}
          onYearsChange={(next) => {
            setYears(next);
            args.onYearsChange(next);
          }}
          choice={choice}
          onChoiceChange={(next) => {
            setChoice((previous) => previous && { ...previous, value: next });
            args.onChoiceChange(next);
          }}
          groupBy={groupBy}
          onGroupByChange={(next) => {
            setGroupBy(next);
            args.onGroupByChange(next);
          }}
          filters={filters}
          onFiltersChange={(next) => {
            setFilters((previous) => ({ ...previous, ...next }));
            args.onFiltersChange(next);
          }}
          modified={modified}
          onReset={() => {
            setYears({});
            setGroupBy("profile");
            setFilters({});
            args.onReset();
          }}
        />
      </div>
    </div>
  );
}

const meta = preview.meta({
  title: "Features/Statistics/Filter sheet",
  component: StatisticsFilterSheet,
  subcomponents: { StatisticsFiltersAction },
  args: {
    years: {},
    groupBy: "profile",
    filters: {},
    modified: false,
    onYearsChange: fn(),
    onChoiceChange: fn(),
    onGroupByChange: fn(),
    onFiltersChange: fn(),
    onReset: fn(),
  },
  render: (args) => <FilterSheetStory {...args} />,
  parameters: {
    layout: "fullscreen",
    controls: { include: [] },
    tanstack: { router: { context: { supabase, account: null } } },
    docs: {
      description: {
        component:
          "Chooses the years, grouping, and catalogue filters every statistics view shares. The app bar button opens it and shows a badge while anything differs from the defaults; Reset returns to them. The year slider spans the catalogue's dated sets, and choosing its full range clears the years rather than counting as a filter.",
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
      http.post(`${origin}/rest/v1/rpc/statistics_year_bounds`, () => HttpResponse.json(bounds)),
      http.get(`${origin}/rest/v1/profiles`, () =>
        HttpResponse.json([
          { name: "GMK", cherry: true },
          { name: "KAT", cherry: false },
        ]),
      ),
      http.get(`${origin}/rest/v1/materials`, () =>
        HttpResponse.json([{ name: "ABS" }, { name: "PBT" }]),
      ),
      http.get(`${origin}/rest/v1/manufacturers`, () =>
        HttpResponse.json([{ name: "GMK" }, { name: "Keyreative" }]),
      ),
      http.get(`${origin}/rest/v1/designers`, () =>
        HttpResponse.json([{ username: "eskimojo" }, { username: "Rensuya" }]),
      ),
      http.get(`${origin}/rest/v1/vendors`, () =>
        HttpResponse.json([{ name: "Example Keys" }, { name: "Other Keys" }]),
      ),
      http.post(`${origin}/rest/v1/rpc/listing_regions`, () =>
        HttpResponse.json(["Europe", "United Kingdom"]),
      ),
    );
  },
});

/** Every year and no filters, so the button has no badge and Reset is unavailable. */
export const Default = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter statistics" }));
    const lastYear = await canvas.findByRole("slider", { name: /^Last year/ });
    await expect(lastYear).toHaveValue("2027");
    await expect(canvas.getByRole("button", { name: "Reset" })).toBeDisabled();

    // Narrowing the years is a filter; returning to the full range clears it again.
    lastYear.focus();
    await userEvent.keyboard("{ArrowLeft}");
    await waitFor(() => expect(args.onYearsChange).toHaveBeenLastCalledWith({ to: 2026 }));
    await expect(canvas.getByRole("button", { name: "Reset" })).toBeEnabled();
    await userEvent.keyboard("{ArrowRight}");
    await waitFor(() => expect(args.onYearsChange).toHaveBeenLastCalledWith({}));
    await expect(canvas.getByRole("button", { name: "Reset" })).toBeDisabled();
  },
});

/** Every dated set is from one year, so the sheet names it in place of a slider. */
export const SingleYear = meta.story({
  name: "Single year",
  beforeEach({ msw }) {
    msw.use(
      http.post(`${origin}/rest/v1/rpc/statistics_year_bounds`, () =>
        HttpResponse.json({ first_year: 2026, last_year: 2026 }),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter statistics" }));
    await expect(canvas.findByText("2026")).resolves.toBeVisible();
    await expect(canvas.queryByRole("slider")).not.toBeInTheDocument();
  },
});

/** Narrowed years, a different grouping, and a profile filter, so Reset returns to the defaults. */
export const Modified = meta.story({
  args: {
    years: { from: 2020 },
    groupBy: "designer",
    filters: { profiles: ["GMK"] },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter statistics" }));
    await expect(await canvas.findByRole("slider", { name: /^First year/ })).toHaveValue("2020");
    await userEvent.click(canvas.getByRole("button", { name: "Reset" }));
    await expect(args.onReset).toHaveBeenCalledOnce();
    await waitFor(() =>
      expect(canvas.getByRole("slider", { name: /^First year/ })).toHaveValue("2014"),
    );
    await expect(canvas.getByRole("button", { name: "Reset" })).toBeDisabled();
  },
});

/** No profile is tagged Cherry, so leaving Cherry out excludes nothing and selects no profiles. */
export const NoCherryProfiles = meta.story({
  name: "No Cherry profiles",
  args: { filters: { cherry: false } },
  beforeEach({ msw }) {
    msw.use(
      http.get(`${origin}/rest/v1/profiles`, () =>
        HttpResponse.json([
          { name: "KAT", cherry: false },
          { name: "SA", cherry: false },
        ]),
      ),
    );
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter statistics" }));
    const profiles = await canvas.findByRole("combobox", { name: "Profiles" });
    await expect(canvas.getByRole("button", { name: "Any Cherry" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(profiles).toHaveValue("None selected");

    // Choosing a profile excludes only that one, not every other profile.
    await userEvent.click(profiles);
    await userEvent.click(canvas.getByRole("option", { name: "KAT" }));
    await expect(args.onFiltersChange).toHaveBeenLastCalledWith({
      profiles: ["KAT"],
      excludeProfiles: true,
      cherry: undefined,
    });
  },
});

/**
 * Some views also take a choice of what they show, such as Timelines counting group buys or
 * interest checks. It's a view setting rather than a filter, so it shows no badge.
 */
export const ViewChoice = meta.story({
  name: "View choice",
  args: {
    choice: {
      heading: "Count sets by",
      value: "gb",
      options: [
        { value: "gb", label: "Group buys", icon: "shopping_cart" },
        { value: "ic", label: "Interest checks", icon: "forum" },
      ],
    },
  },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter statistics" }));
    const interestChecks = await canvas.findByRole("button", { name: "Interest checks" });
    await userEvent.click(interestChecks);
    await expect(args.onChoiceChange).toHaveBeenCalledExactlyOnceWith("ic");
    await expect(interestChecks).toHaveAttribute("aria-pressed", "true");
  },
});

/** The years can't load, so the sheet offers a retry in their place. */
export const YearsError = meta.story({
  name: "Years error",
  beforeEach({ msw }) {
    msw.use(
      http.post(`${origin}/rest/v1/rpc/statistics_year_bounds`, () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 503 }),
      ),
    );
  },
  play: async ({ canvas, userEvent }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Filter statistics" }));
    await expect(canvas.findByRole("button", { name: "Retry" })).resolves.toBeVisible();
  },
});
