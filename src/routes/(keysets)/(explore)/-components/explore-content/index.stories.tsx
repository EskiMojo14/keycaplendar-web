import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor } from "storybook/test";

import {
  ExploreFilterDrawer,
  ExploreFiltersAction,
} from "#/routes/(keysets)/(explore)/-components/explore-filter-drawer";
import { exploreSortDefaults } from "#/routes/(keysets)/(explore)/-constants";
import { defaultKeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { SnackbarHost } from "#/shared/components/snackbar";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { createDisposablePromise } from "#test/common/disposable-promise";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { Database } from "#types/supabase";

import { ExploreContent } from ".";

import "./index.css";
import "#/routes/(keysets)/(explore)/-components/explore-filter-drawer/index.css";
import "#/routes/(keysets)/search/-components/results/index.css";
import "#/shared/components/filter-controls/index.css";

const supabase = createClient<Database>("https://explore.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const endpoint = "https://explore.storybook.test/rest/v1/rpc/keyset_results";
const examples = [
  { ...katLich, thumbnail: katLichThumbnail, group_count: 1 },
  { ...wsMizu, thumbnail: wsMizuThumbnail, group_count: 1 },
];

type ExploreStoryProps = ComponentProps<typeof ExploreContent>;
interface ResultRequest {
  p_group_by: string;
  p_profiles?: Array<string>;
}
type ResultExample = (typeof examples)[number] & { group_value: string | null };

function ExploreStory(args: ExploreStoryProps) {
  const [selection, setSelection] = useState({
    sortBy: args.sortBy,
    sortDir: args.sortDir,
    groupBy: args.groupBy,
    profiles: args.profiles,
  });
  const defaults = exploreSortDefaults[args.tab];
  const modified =
    selection.sortBy !== defaults.sortBy ||
    selection.sortDir !== defaults.sortDir ||
    selection.groupBy !== defaultKeysetGrouping(defaults.sortBy);
  return (
    <>
      <TopAppBar
        title="KeycapLendar"
        actions={
          <ExploreFiltersAction
            modified={modified}
            filtersModified={selection.profiles !== undefined}
          />
        }
      />
      <ExploreContent
        {...args}
        {...selection}
        modified={modified}
        onSortChange={(next) => {
          setSelection((previous) => ({
            ...previous,
            ...next,
            groupBy:
              previous.sortBy === next.sortBy
                ? previous.groupBy
                : defaultKeysetGrouping(next.sortBy),
          }));
          args.onSortChange(next);
        }}
        onGroupByChange={(groupBy) => {
          setSelection((previous) => ({ ...previous, groupBy }));
          args.onGroupByChange(groupBy);
        }}
        onResetSort={() => {
          setSelection((previous) => ({
            ...previous,
            ...defaults,
            groupBy: defaultKeysetGrouping(defaults.sortBy),
          }));
          args.onResetSort();
        }}
        onProfilesChange={(profiles) => {
          setSelection((previous) => ({ ...previous, profiles }));
          args.onProfilesChange(profiles);
        }}
      />
    </>
  );
}

const meta = preview.meta({
  title: "Features/Explore",
  component: ExploreContent,
  subcomponents: { ExploreFilterDrawer, ExploreFiltersAction },
  args: {
    tab: "calendar",
    ...exploreSortDefaults.calendar,
    groupBy: "gb_launch",
    modified: false,
    onSortChange: fn(),
    onGroupByChange: fn(),
    onResetSort: fn(),
    onProfilesChange: fn(),
  },
  render: (args) => <ExploreStory {...args} />,
  parameters: {
    layout: "fullscreen",
    controls: { include: ["tab"] },
    tanstack: { router: { context: { supabase, account: null } } },
  },
  decorators: [
    (Story) => {
      const [store] = useState(makeStore);
      const [queryClient] = useState(makeQueryClient);
      return (
        <Provider store={store}>
          <QueryClientProvider client={queryClient}>
            <div style={{ display: "flex", flexDirection: "column", minHeight: "100dvh" }}>
              <Story />
            </div>
            <SnackbarHost />
          </QueryClientProvider>
        </Provider>
      );
    },
  ],
  beforeEach({ msw }) {
    msw.use(
      http.post<never, ResultRequest>(endpoint, async ({ request }) => {
        const { p_group_by: groupBy, p_profiles: profiles } = await request.json();
        const matching =
          profiles === undefined
            ? examples
            : examples.filter((item) => profiles.includes(item.profile));
        const entries = matching.flatMap((keyset): Array<ResultExample> =>
          groupBy === "designer"
            ? keyset.designers.map((designer) => ({ ...keyset, group_value: designer }))
            : [{ ...keyset, group_value: null }],
        );
        return HttpResponse.json(entries);
      }),
      http.get("https://explore.storybook.test/rest/v1/profiles", () =>
        HttpResponse.json([{ name: "KAT" }, { name: "WS" }]),
      ),
    );
  },
});

export const Filters = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    const filter = canvas.getByRole("button", { name: "Sort and filter" });
    await expect(filter).not.toHaveAccessibleDescription();
    await userEvent.click(filter);
    await waitFor(() =>
      expect(canvas.getByRole("dialog", { name: "Sort and filter" })).toBeVisible(),
    );
    await expect(canvas.getByRole("heading", { name: /^Sort$/ })).toBeVisible();
    const sort = canvas.getByRole("combobox", { name: "Sort by" });
    const grouping = canvas.getByRole("combobox", { name: "Group by" });
    const reset = canvas.getByRole("button", { name: /^Reset$/ });
    await expect(reset).toBeDisabled();
    await expect(sort).toHaveValue("Group-buy launch");
    await expect(grouping).toHaveValue("Group-buy month");
    await expect(canvas.getByRole("button", { name: "Oldest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(sort);
    await userEvent.click(canvas.getByRole("option", { name: /^Designer$/ }));
    await expect(sort).toHaveValue("Designer");
    await expect(grouping).toHaveValue("Designer");
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      sortBy: "designer",
      sortDir: "asc",
    });
    await expect(filter).toHaveAccessibleDescription("Sort settings changed");
    await expect(reset).toBeEnabled();
    await userEvent.click(grouping);
    await userEvent.click(canvas.getByRole("option", { name: /^None$/ }));
    await expect(grouping).toHaveValue("None");
    await expect(args.onGroupByChange).toHaveBeenLastCalledWith("none");
    await userEvent.click(canvas.getByRole("button", { name: "Z-A" }));
    await expect(grouping).toHaveValue("None");
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      sortBy: "designer",
      sortDir: "desc",
    });
    await userEvent.click(reset);
    await expect(sort).toHaveValue("Group-buy launch");
    await expect(grouping).toHaveValue("Group-buy month");
    await expect(canvas.getByRole("button", { name: "Oldest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await expect(args.onResetSort).toHaveBeenCalledOnce();
    await expect(filter).not.toHaveAccessibleDescription();
    await expect(reset).toBeDisabled();
    await expect(canvas.getByRole("heading", { name: "Filters" })).toBeVisible();
    await expect(canvas.getByRole("combobox", { name: "Profiles" })).toHaveValue("All selected");
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Sort and filter" })).not.toBeInTheDocument(),
    );
  },
});

export const ProfileFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.findByRole("combobox", { name: "Profiles" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Select no Profiles" }));
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("combobox", { name: "Profiles" }));
    await userEvent.click(canvas.getByRole("option", { name: "KAT" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument();
    await expect(args.onProfilesChange).toHaveBeenLastCalledWith(["KAT"]);
    await expect(
      canvas.getByRole("button", { name: "Sort and filter" }),
    ).toHaveAccessibleDescription("Filters changed");
  },
});

export const DateSort = meta.story({
  args: { sortBy: "gb_launch", sortDir: "desc", groupBy: "none" },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.getByRole("combobox", { name: "Sort by" })).toHaveValue("Group-buy launch");
    await expect(canvas.getByRole("combobox", { name: "Group by" })).toHaveValue("None");
    await expect(canvas.getByRole("button", { name: "Newest" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(canvas.getByRole("button", { name: "Oldest" }));
    await expect(args.onSortChange).toHaveBeenLastCalledWith({
      sortBy: "gb_launch",
      sortDir: "asc",
    });
  },
});

export const InterestChecks = meta.story({
  args: { tab: "ic", ...exploreSortDefaults.ic, groupBy: "ic_date" },
});

export const Previous = meta.story({
  args: { tab: "previous", ...exploreSortDefaults.previous, groupBy: "gb_launch" },
});

export const Archive = meta.story({
  args: { tab: "archive", ...exploreSortDefaults.archive, groupBy: "profile" },
});

const paginatedExamples = Array.from({ length: 49 }, (_, index) => ({
  ...examples[0],
  id: `pagination-${index}`,
  colorway: `Colourway ${index + 1}`,
  group_value: null,
  group_count: 49,
}));
const favouritesEndpoint = "https://explore.storybook.test/rest/v1/user_keysets";

export const PaginatedFavourites = meta.story({
  args: { tab: "archive", ...exploreSortDefaults.archive, groupBy: "none" },
  parameters: {
    tanstack: {
      router: {
        context: {
          account: {
            id: "storybook-account",
            name: "Example user",
            metadata: { avatar_color: null },
            roles: [],
          },
        },
      },
    },
  },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
        return HttpResponse.json(paginatedExamples.slice(offset, offset + 49));
      }),
      http.get(favouritesEndpoint, () => HttpResponse.json([{ keyset_id: "pagination-0" }])),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    const firstLink = await canvas.findByRole("link", { name: "KAT Colourway 1" });
    const firstFavourite = canvas.getByRole("button", {
      name: "Favourite KAT Colourway 1",
    });
    await waitFor(() => expect(firstFavourite).toHaveAttribute("aria-disabled", "false"));
    using gate = createDisposablePromise();
    const requestedIds: Array<string | null> = [];
    msw.use(
      http.get(favouritesEndpoint, async ({ request }) => {
        requestedIds.push(new URL(request.url).searchParams.get("keyset_id"));
        await gate.promise;
        return HttpResponse.json({ message: "Unavailable" }, { status: 400 });
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Load more sets" }));
    await expect(canvas.findByRole("link", { name: "KAT Colourway 49" })).resolves.toBeVisible();
    await expect(canvas.getByRole("link", { name: "KAT Colourway 1" })).toBe(firstLink);
    await expect(firstFavourite).toHaveAttribute("aria-disabled", "false");
    const nextFavourite = canvas.getByRole("button", {
      name: "Favourite KAT Colourway 49",
    });
    await expect(nextFavourite).toHaveAttribute("aria-disabled", "true");
    gate.resolve();
    await waitFor(() => expect(canvas.getByText("Favourites could not be loaded.")).toBeVisible(), {
      timeout: 5000,
    });
    await expect(canvas.getByRole("link", { name: "KAT Colourway 1" })).toBe(firstLink);
    await expect(firstFavourite).toHaveAttribute("aria-disabled", "false");
    await expect(firstFavourite).toHaveAttribute("aria-pressed", "true");
    await expect(requestedIds).toEqual(["in.(pagination-48)", "in.(pagination-48)"]);
    msw.use(
      http.get(favouritesEndpoint, () => HttpResponse.json([{ keyset_id: "pagination-48" }])),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Retry favourites" }));
    await waitFor(() => expect(nextFavourite).toHaveAttribute("aria-disabled", "false"));
    await expect(nextFavourite).toHaveAttribute("aria-pressed", "true");
    await expect(firstFavourite).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(canvas.queryByText("Favourites could not be loaded.")).not.toBeInTheDocument(),
    );
  },
});

const designerOccurrences = [
  ...paginatedExamples.slice(0, 48).map((keyset) => ({
    ...keyset,
    designers: ["Alice", "Zoe"],
    group_value: "Alice",
    group_count: 48,
  })),
  { ...paginatedExamples[0], designers: ["Alice", "Zoe"], group_value: "Zoe", group_count: 1 },
];

export const PaginatedDesignerGroups = meta.story({
  args: { tab: "archive", ...exploreSortDefaults.archive, groupBy: "designer" },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
        return HttpResponse.json(designerOccurrences.slice(offset, offset + 49));
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const first = await canvas.findByRole("link", { name: "KAT Colourway 1" });
    await expect(canvas.getByRole("heading", { name: "Alice (48)" })).toBeVisible();
    await expect(canvas.queryByRole("heading", { name: /^Zoe \(/ })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Load more sets" }));
    await expect(canvas.findByRole("heading", { name: "Zoe (1)" })).resolves.toBeVisible();
    await expect(canvas.getAllByRole("link", { name: "KAT Colourway 1" })).toHaveLength(2);
    await expect(canvas.getAllByRole("link", { name: "KAT Colourway 1" })[0]).toBe(first);
  },
});

export const Empty = meta.story({
  beforeEach({ msw }) {
    msw.use(http.post(endpoint, () => HttpResponse.json([])));
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "No current or upcoming sets" }),
    ).resolves.toBeVisible();
  },
});

export const Loading = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, async () => {
        await delay("infinite");
        return HttpResponse.json([]);
      }),
    );
  },
});

export const ErrorState = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, () => HttpResponse.json({ message: "Unavailable" }, { status: 400 })),
    );
  },
  play: async ({ canvas }) => {
    await expect(
      canvas.findByRole("heading", { name: "Could not load sets" }, { timeout: 10_000 }),
    ).resolves.toBeVisible();
    await expect(canvas.getByRole("button", { name: "Retry" })).toBeVisible();
  },
});
