import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor, within } from "storybook/test";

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
import "#/routes/(keysets)/-components/keyset-results/index.css";
import "#/shared/components/filter-controls/index.css";

const supabase = createClient<Database>("https://explore.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const endpoint = "https://explore.storybook.test/rest/v1/rpc/keyset_results";
const favouritesEndpoint = "https://explore.storybook.test/rest/v1/user_keysets";
const examples = [
  { ...katLich, material: "PBT", thumbnail: katLichThumbnail, group_count: 1 },
  { ...wsMizu, material: "ABS", shipped: null, thumbnail: wsMizuThumbnail, group_count: 1 },
];

type ExploreStoryProps = ComponentProps<typeof ExploreContent>;
interface ResultRequest {
  p_group_by: string;
  p_sort_dir?: "asc" | "desc";
  p_profiles?: Array<string>;
  p_materials?: Array<string>;
  p_regions?: Array<string>;
  p_exclude_regions?: boolean;
  p_vendors?: Array<string>;
  p_exclude_vendors?: boolean;
  p_designers?: Array<string>;
  p_exclude_designers?: boolean;
  p_shipped?: boolean;
  p_cherry?: boolean;
  p_saved_categories?: Array<"favorites" | "bought">;
  p_colours?: Array<[string, string]>;
  p_every_colour?: boolean;
}
type ResultExample = (typeof examples)[number] & { group_value: string | null };
const listings = [
  { id: katLich.id, vendor: "Example Keys", regions: ["Europe", "United Kingdom"] },
  { id: wsMizu.id, vendor: "Other Keys", regions: ["Asia"] },
];

function matchesSelection(
  options: ReadonlyArray<string>,
  selection: Array<string> | undefined,
  exclude: boolean | undefined,
) {
  if (selection === undefined) return true;
  const matches = selection.some((value) => options.includes(value));
  return exclude ? selection.length > 0 && !matches : matches;
}

function ExploreStory(args: ExploreStoryProps) {
  const [selection, setSelection] = useState({
    sortBy: args.sortBy,
    sortDir: args.sortDir,
    groupBy: args.groupBy,
    profiles: args.profiles,
    cherry: args.cherry,
    materials: args.materials,
    regions: args.regions,
    excludeRegions: args.excludeRegions,
    vendors: args.vendors,
    excludeVendors: args.excludeVendors,
    designers: args.designers,
    excludeDesigners: args.excludeDesigners,
    shipped: args.shipped,
    savedCategories: args.savedCategories,
    colours: args.colours,
    everyColour: args.everyColour,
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
            filtersModified={
              selection.profiles !== undefined ||
              Boolean(selection.cherry) ||
              selection.materials !== undefined ||
              selection.regions !== undefined ||
              Boolean(selection.excludeRegions) ||
              selection.vendors !== undefined ||
              Boolean(selection.excludeVendors) ||
              selection.designers !== undefined ||
              Boolean(selection.excludeDesigners) ||
              selection.shipped !== undefined ||
              Boolean(selection.savedCategories?.length) ||
              Boolean(selection.colours?.length) ||
              Boolean(selection.everyColour)
            }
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
          setSelection((previous) => ({ ...previous, profiles, cherry: false }));
          args.onProfilesChange(profiles);
        }}
        onMaterialsChange={(materials) => {
          setSelection((previous) => ({ ...previous, materials }));
          args.onMaterialsChange(materials);
        }}
        onCherryChange={(cherry) => {
          setSelection((previous) => ({ ...previous, profiles: undefined, cherry }));
          args.onCherryChange(cherry);
        }}
        onRegionsChange={(regions) => {
          setSelection((previous) => ({ ...previous, regions }));
          args.onRegionsChange(regions);
        }}
        onExcludeRegionsChange={(excludeRegions) => {
          setSelection((previous) => ({ ...previous, excludeRegions }));
          args.onExcludeRegionsChange(excludeRegions);
        }}
        onVendorsChange={(vendors) => {
          setSelection((previous) => ({ ...previous, vendors }));
          args.onVendorsChange(vendors);
        }}
        onExcludeVendorsChange={(excludeVendors) => {
          setSelection((previous) => ({ ...previous, excludeVendors }));
          args.onExcludeVendorsChange(excludeVendors);
        }}
        onDesignersChange={(designers) => {
          setSelection((previous) => ({ ...previous, designers }));
          args.onDesignersChange(designers);
        }}
        onExcludeDesignersChange={(excludeDesigners) => {
          setSelection((previous) => ({ ...previous, excludeDesigners }));
          args.onExcludeDesignersChange(excludeDesigners);
        }}
        onShippedChange={(shipped) => {
          setSelection((previous) => ({ ...previous, shipped }));
          args.onShippedChange(shipped);
        }}
        onColoursChange={(colours) => {
          setSelection((previous) => ({ ...previous, colours }));
          args.onColoursChange(colours);
        }}
        onEveryColourChange={(everyColour) => {
          setSelection((previous) => ({ ...previous, everyColour }));
          args.onEveryColourChange(everyColour);
        }}
        onSavedCategoryToggle={(category) => {
          setSelection((previous) => {
            const current = previous.savedCategories ?? [];
            const next = current.includes(category)
              ? current.filter((value) => value !== category)
              : [...current, category];
            return { ...previous, savedCategories: next.length ? next : undefined };
          });
          args.onSavedCategoryToggle(category);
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
    onCherryChange: fn(),
    onMaterialsChange: fn(),
    onRegionsChange: fn(),
    onExcludeRegionsChange: fn(),
    onVendorsChange: fn(),
    onExcludeVendorsChange: fn(),
    onDesignersChange: fn(),
    onExcludeDesignersChange: fn(),
    onShippedChange: fn(),
    onSavedCategoryToggle: fn(),
    onColoursChange: fn(),
    onEveryColourChange: fn(),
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
        const {
          p_group_by: groupBy,
          p_profiles: profiles,
          p_materials: materials,
          p_regions: regions,
          p_exclude_regions: excludeRegions,
          p_vendors: vendors,
          p_exclude_vendors: excludeVendors,
          p_designers: designers,
          p_exclude_designers: excludeDesigners,
          p_shipped: shipped,
          p_cherry: cherry,
          p_saved_categories: savedCategories,
          p_colours: colours,
          p_every_colour: everyColour,
        } = await request.json();
        const matching = examples.filter(
          (item) =>
            (!colours?.length ||
              (everyColour ? colours.every.bind(colours) : colours.some.bind(colours))(
                ([system, code]) =>
                  (item.id === katLich.id &&
                    system === "Generic" &&
                    ["Purple", "Yellow"].includes(code)) ||
                  (item.id === wsMizu.id && system === "Generic" && code === "Blue"),
              )) &&
            (!cherry || item.profile === "WS") &&
            (savedCategories === undefined ||
              (savedCategories.includes("favorites") && item.id === katLich.id) ||
              (savedCategories.includes("bought") && item.id === wsMizu.id)) &&
            (shipped === undefined || (item.shipped ?? false) === shipped) &&
            (profiles === undefined || profiles.includes(item.profile)) &&
            (materials === undefined || materials.includes(item.material)) &&
            ((regions === undefined && vendors === undefined) ||
              listings.some(
                (listing) =>
                  listing.id === item.id &&
                  (vendors === undefined ||
                    matchesSelection([listing.vendor], vendors, excludeVendors)) &&
                  (regions === undefined ||
                    matchesSelection(listing.regions, regions, excludeRegions)),
              )),
        );
        const entries = matching.flatMap((keyset): Array<ResultExample> =>
          groupBy === "designer"
            ? keyset.designers
                .filter((designer) => matchesSelection([designer], designers, excludeDesigners))
                .map((designer) => ({ ...keyset, group_value: designer }))
            : matchesSelection(keyset.designers, designers, excludeDesigners)
              ? [{ ...keyset, group_value: null }]
              : [],
        );
        return HttpResponse.json(entries);
      }),
      http.get("https://explore.storybook.test/rest/v1/profiles", () =>
        HttpResponse.json([
          { name: "KAT", cherry: false },
          { name: "WS", cherry: true },
        ]),
      ),
      http.get("https://explore.storybook.test/rest/v1/materials", () =>
        HttpResponse.json([{ name: "ABS" }, { name: "Aluminium" }, { name: "PBT" }]),
      ),
      http.get("https://explore.storybook.test/rest/v1/colors", () =>
        HttpResponse.json([
          { system_name: "Generic", code: "Blue", hex: "#4169e1" },
          { system_name: "Generic", code: "Purple", hex: "#800080" },
          { system_name: "Generic", code: "Yellow", hex: null },
          { system_name: "RAL", code: "Purple", hex: "#663399" },
        ]),
      ),
      http.post("https://explore.storybook.test/rest/v1/rpc/listing_regions", () =>
        HttpResponse.json(["Asia", "Europe", "United Kingdom"]),
      ),
      http.get("https://explore.storybook.test/rest/v1/vendors", () =>
        HttpResponse.json([{ name: "Example Keys" }, { name: "Other Keys" }]),
      ),
      http.get("https://explore.storybook.test/rest/v1/designers", () =>
        HttpResponse.json([{ username: "eskimojo" }, { username: "Rensuya" }]),
      ),
    );
  },
});

export const ColourFiltering = meta.story({
  play: async ({ canvas, userEvent }) => {
    await expect(canvas.findByRole("article", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    const field = await canvas.findByRole("combobox", { name: "Colours" });
    await userEvent.click(field);
    await waitFor(() => expect(canvas.getByRole("group", { name: "Generic" })).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("group", { name: "RAL" })).toBeVisible());
    const generic = canvas.getByRole("group", { name: "Generic" });
    await userEvent.click(within(generic).getByRole("option", { name: "Purple" }));
    await userEvent.click(within(generic).getByRole("option", { name: "Blue" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("article", { name: "WS Mizu" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Match every selected colour" }));
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Clear colours" }));
    await expect(canvas.findByRole("article", { name: "KAT Lich" })).resolves.toBeVisible();
  },
});

export const Sorting = meta.story({
  play: async ({ canvas, userEvent, msw }) => {
    await expect(canvas.findByRole("article", { name: "KAT Lich" })).resolves.toBeVisible();
    using gate = createDisposablePromise();
    msw.use(
      http.post<never, ResultRequest>(endpoint, async ({ request }) => {
        const { p_sort_dir: direction } = await request.json();
        if (direction === "desc") await gate.promise;
        const ordered = direction === "desc" ? examples.toReversed() : examples;
        return HttpResponse.json(ordered.map((keyset) => ({ ...keyset, group_value: null })));
      }),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await userEvent.click(canvas.getByRole("button", { name: "Newest" }));
    await expect(canvas.findByText("Updating sort order")).resolves.toBeInTheDocument();
    gate.resolve();
    await waitFor(() => expect(canvas.queryByText("Updating sort order")).not.toBeInTheDocument());
    await waitFor(async () => {
      const articles = canvas.getAllByRole("article");
      await expect(articles[0]).toHaveAccessibleName("WS Mizu");
      await expect(articles[1]).toHaveAccessibleName("KAT Lich");
    });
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
    await expect(canvas.queryByRole("button", { name: "Favourites" })).not.toBeInTheDocument();
    await expect(canvas.getByRole("combobox", { name: "Profiles" })).toHaveValue("All selected");
    await userEvent.click(canvas.getByRole("button", { name: "Close" }));
    await waitFor(() =>
      expect(canvas.queryByRole("dialog", { name: "Sort and filter" })).not.toBeInTheDocument(),
    );
  },
});

export const SavedFiltering = meta.story({
  parameters: {
    tanstack: {
      router: {
        context: {
          account: {
            id: "storybook-account",
            name: "Example user",
            metadata: { avatar_color: null },
            roles: new Set(),
          },
        },
      },
    },
  },
  beforeEach({ msw }) {
    msw.use(http.get(favouritesEndpoint, () => HttpResponse.json([{ keyset_id: katLich.id }])));
  },
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    const favourites = canvas.getByRole("button", { name: "Favourites" });
    const bought = canvas.getByRole("button", { name: "Bought" });
    await userEvent.click(favourites);
    await expect(favourites).toHaveAttribute("aria-pressed", "true");
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await userEvent.click(bought);
    await expect(bought).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await userEvent.click(favourites);
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
    await expect(args.onSavedCategoryToggle).toHaveBeenLastCalledWith("favorites");
    await userEvent.click(bought);
    await expect(bought).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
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
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(args.onProfilesChange).toHaveBeenLastCalledWith(["KAT"]);
    await expect(
      canvas.getByRole("button", { name: "Sort and filter" }),
    ).toHaveAccessibleDescription("Filters changed");
  },
});

export const MaterialFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.findByRole("combobox", { name: "Materials" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Select no Materials" }));
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("combobox", { name: "Materials" }));
    await userEvent.click(canvas.getByRole("option", { name: "PBT" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(args.onMaterialsChange).toHaveBeenLastCalledWith(["PBT"]);
    await expect(
      canvas.getByRole("button", { name: "Sort and filter" }),
    ).toHaveAccessibleDescription("Filters changed");
  },
});

export const UnavailableFilterSelection = meta.story({
  args: { profiles: ["KAT", "Old profile"], cherry: true },
  play: async ({ canvas, userEvent, args }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    const profiles = await canvas.findByRole("combobox", { name: "Profiles" });
    await expect(profiles).toHaveValue("KAT, Old profile");
    await expect(canvas.getByRole("button", { name: "Any Cherry" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await userEvent.click(profiles);
    await userEvent.click(canvas.getByRole("option", { name: "Old profile" }));
    await userEvent.keyboard("{Escape}");
    await expect(profiles).toHaveValue("KAT");
    await expect(args.onProfilesChange).toHaveBeenLastCalledWith(["KAT"]);
  },
});

export const CherryFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.findByRole("combobox", { name: "Profiles" })).resolves.toBeVisible();
    const cherry = canvas.getByRole("button", { name: "Any Cherry" });
    await userEvent.click(cherry);
    await expect(cherry).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.getByRole("combobox", { name: "Profiles" })).toHaveValue("WS");
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
    await expect(args.onCherryChange).toHaveBeenLastCalledWith(true);
    await userEvent.click(canvas.getByRole("button", { name: "Select no Profiles" }));
    await expect(cherry).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
    await userEvent.click(cherry);
    await userEvent.click(cherry);
    await expect(canvas.getByRole("combobox", { name: "Profiles" })).toHaveValue("All selected");
    await expect(args.onCherryChange).toHaveBeenLastCalledWith(false);
  },
});

export const ListingFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.findByRole("combobox", { name: "Regions" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Select no Regions" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Regions" }));
    await userEvent.click(canvas.getByRole("option", { name: "Europe" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Select no Vendors" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Vendors" }));
    await userEvent.click(canvas.getByRole("option", { name: "Other Keys" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
    await expect(args.onRegionsChange).toHaveBeenLastCalledWith(["Europe"]);
    await expect(args.onVendorsChange).toHaveBeenLastCalledWith(["Other Keys"]);
    await expect(
      canvas.getByRole("button", { name: "Sort and filter" }),
    ).toHaveAccessibleDescription("Filters changed");
  },
});

export const ExcludingListingFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.findByRole("combobox", { name: "Regions" })).resolves.toBeVisible();
    await expect(
      canvas.findByRole("heading", { name: "Regions", level: 3 }),
    ).resolves.toBeVisible();
    await expect(
      canvas.findByRole("group", { name: "Regions selection mode" }),
    ).resolves.toBeVisible();
    const excludeRegions = canvas.getByRole("button", { name: "Exclude Regions" });
    await userEvent.click(excludeRegions);
    await expect(excludeRegions).toBePressed();
    const regions = canvas.getByRole("combobox", { name: "Regions" });
    await expect(regions).toHaveValue("None selected");
    await userEvent.click(regions);
    await userEvent.click(canvas.getByRole("option", { name: "Asia" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(args.onExcludeRegionsChange).toHaveBeenLastCalledWith(true);
    await expect(args.onRegionsChange).toHaveBeenLastCalledWith(["Asia"]);

    await expect(canvas.findByRole("combobox", { name: "Vendors" })).resolves.toBeVisible();
    await expect(
      canvas.findByRole("heading", { name: "Vendors", level: 3 }),
    ).resolves.toBeVisible();
    await expect(
      canvas.findByRole("group", { name: "Vendors selection mode" }),
    ).resolves.toBeVisible();
    const excludeVendors = canvas.getByRole("button", { name: "Exclude Vendors" });
    await userEvent.click(excludeVendors);
    await expect(excludeVendors).toBePressed();
    const vendors = canvas.getByRole("combobox", { name: "Vendors" });
    await expect(vendors).toHaveValue("None selected");
    await userEvent.click(vendors);
    await userEvent.click(canvas.getByRole("option", { name: "Other Keys" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(args.onExcludeVendorsChange).toHaveBeenLastCalledWith(true);
    await expect(args.onVendorsChange).toHaveBeenLastCalledWith(["Other Keys"]);
  },
});

export const DesignerFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(canvas.findByRole("combobox", { name: "Designers" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Select no Designers" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Designers" }));
    await userEvent.click(canvas.getByRole("option", { name: "eskimojo" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(args.onDesignersChange).toHaveBeenLastCalledWith(["eskimojo"]);
    await expect(
      canvas.getByRole("button", { name: "Sort and filter" }),
    ).toHaveAccessibleDescription("Filters changed");
    await expect(
      canvas.findByRole("heading", { name: "Designers", level: 3 }),
    ).resolves.toBeVisible();
    await expect(
      canvas.findByRole("group", { name: "Designers selection mode" }),
    ).resolves.toBeVisible();
    const excludeDesigners = canvas.getByRole("button", { name: "Exclude Designers" });
    await userEvent.click(excludeDesigners);
    await expect(excludeDesigners).toBePressed();
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
    await expect(args.onExcludeDesignersChange).toHaveBeenLastCalledWith(true);
  },
});

export const ShippingFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    const shipped = canvas.getByRole("button", { name: /^Shipped$/ });
    const unshipped = canvas.getByRole("button", { name: "Unshipped" });
    await userEvent.click(shipped);
    await expect(shipped).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await userEvent.click(unshipped);
    await expect(shipped).toHaveAttribute("aria-pressed", "false");
    await expect(unshipped).toHaveAttribute("aria-pressed", "true");
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
    await expect(args.onShippedChange).toHaveBeenLastCalledWith(false);
    await userEvent.click(unshipped);
    await expect(unshipped).toHaveAttribute("aria-pressed", "false");
    await expect(canvas.findByRole("heading", { name: "KAT Lich" })).resolves.toBeVisible();
    await expect(canvas.findByRole("heading", { name: "WS Mizu" })).resolves.toBeVisible();
    await expect(args.onShippedChange).toHaveBeenLastCalledWith(undefined);
  },
});

export const FilterOptionsError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.post("https://explore.storybook.test/rest/v1/rpc/listing_regions", () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 400 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await expect(
      canvas.findByText("Could not load regions.", {}, { timeout: 10_000 }),
    ).resolves.toBeVisible();
    await expect(canvas.getByRole("combobox", { name: "Profiles" })).toBeVisible();
    await expect(canvas.getByRole("combobox", { name: "Vendors" })).toBeVisible();
    msw.use(
      http.post("https://explore.storybook.test/rest/v1/rpc/listing_regions", () =>
        HttpResponse.json(["Europe"]),
      ),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(canvas.findByRole("combobox", { name: "Regions" })).resolves.toBeVisible();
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
            roles: new Set(),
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
