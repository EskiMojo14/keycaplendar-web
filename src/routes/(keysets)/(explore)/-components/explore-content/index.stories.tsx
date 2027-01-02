import { createClient } from "@supabase/supabase-js";
import { QueryClientProvider } from "@tanstack/react-query";
import { delay, http, HttpResponse } from "msw";
import { useState } from "react";
import type { ComponentProps } from "react";
import { Provider } from "react-redux";
import { expect, fn, waitFor, within } from "storybook/test";

import { ExploreFilterDrawer } from "#/routes/(keysets)/(explore)/-components/explore-filter-drawer";
import { ExploreFiltersAction } from "#/routes/(keysets)/(explore)/-components/explore-filters-action";
import { exploreSortDefaults } from "#/routes/(keysets)/(explore)/-constants";
import { defaultKeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { SnackbarHost } from "#/shared/components/snackbar";
import { TopAppBar } from "#/shared/components/top-app-bar";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import preview from "#storybook/preview";
import { createDisposablePromise } from "#test/common/disposable-promise";
import katLichSquare from "#test/common/fixtures/kat-lich-square.png?url";
import katLichThumbnail from "#test/common/fixtures/kat-lich.png?url";
import { katLich, wsMizu } from "#test/common/fixtures/keysets";
import wsMizuSquare from "#test/common/fixtures/ws-mizu-square.jpg?url";
import wsMizuThumbnail from "#test/common/fixtures/ws-mizu.jpg?url";
import type { Database } from "#types/supabase";

import { ExploreContent } from ".";

// The filter sheet loads its controls on demand. Load them with the stories, so whichever opens
// the sheet first isn't timed on it.
import "#/routes/(keysets)/(explore)/-components/explore-filter-controls";

import "./index.css";
import "#/routes/(keysets)/(explore)/-components/explore-filter-drawer/index.css";
import "#/routes/(keysets)/-components/catalogue-filter/index.css";
import "#/routes/(keysets)/-components/keyset-results/index.css";
import "#/shared/components/filter-controls/index.css";

const supabase = createClient<Database>("https://explore.storybook.test", "storybook-public-key", {
  auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
});
const endpoint = "https://explore.storybook.test/rest/v1/rpc/keyset_results";
const examples = [
  {
    ...katLich,
    manufacturer: "Keyreative",
    material: "PBT",
    thumbnail: katLichThumbnail,
    square_thumbnail: katLichSquare,
    group_count: 1,
  },
  {
    ...wsMizu,
    material: "ABS",
    shipped: null,
    thumbnail: wsMizuThumbnail,
    square_thumbnail: wsMizuSquare,
    group_count: 1,
  },
];

type ExploreStoryProps = ComponentProps<typeof ExploreContent>;
interface ResultRequest {
  p_group_by: string;
  p_sort_dir?: "asc" | "desc";
  p_profiles?: Array<string>;
  p_exclude_profiles?: boolean;
  p_materials?: Array<string>;
  p_exclude_materials?: boolean;
  p_manufacturers?: Array<string>;
  p_exclude_manufacturers?: boolean;
  p_regions?: Array<string>;
  p_exclude_regions?: boolean;
  p_vendors?: Array<string>;
  p_exclude_vendors?: boolean;
  p_designers?: Array<string>;
  p_exclude_designers?: boolean;
  p_shipped?: boolean;
  p_cherry?: boolean;
  p_colours?: Array<[string, string]>;
  p_colour_match?: "some" | "every" | "exclude";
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

function matchesColours(matches: Array<boolean>, colourMatch: ResultRequest["p_colour_match"]) {
  if (colourMatch === "every") return matches.every(Boolean);
  return matches.some(Boolean) === (colourMatch !== "exclude");
}

function ExploreStory(args: ExploreStoryProps) {
  const [selection, setSelection] = useState({
    sortBy: args.sortBy,
    sortDir: args.sortDir,
    groupBy: args.groupBy,
    profiles: args.profiles,
    excludeProfiles: args.excludeProfiles,
    cherry: args.cherry,
    materials: args.materials,
    excludeMaterials: args.excludeMaterials,
    manufacturers: args.manufacturers,
    excludeManufacturers: args.excludeManufacturers,
    regions: args.regions,
    excludeRegions: args.excludeRegions,
    vendors: args.vendors,
    excludeVendors: args.excludeVendors,
    designers: args.designers,
    excludeDesigners: args.excludeDesigners,
    shipped: args.shipped,
    colours: args.colours,
    colourMatch: args.colourMatch,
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
              Boolean(selection.excludeProfiles) ||
              selection.cherry !== undefined ||
              selection.materials !== undefined ||
              Boolean(selection.excludeMaterials) ||
              selection.manufacturers !== undefined ||
              Boolean(selection.excludeManufacturers) ||
              selection.regions !== undefined ||
              Boolean(selection.excludeRegions) ||
              selection.vendors !== undefined ||
              Boolean(selection.excludeVendors) ||
              selection.designers !== undefined ||
              Boolean(selection.excludeDesigners) ||
              selection.shipped !== undefined ||
              Boolean(selection.colours?.length) ||
              (selection.colourMatch ?? "some") !== "some"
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
        onProfilesChange={(next) => {
          setSelection((previous) => ({ ...previous, ...next }));
          args.onProfilesChange(next);
        }}
        onMaterialsChange={(materials) => {
          setSelection((previous) => ({ ...previous, materials }));
          args.onMaterialsChange(materials);
        }}
        onExcludeMaterialsChange={(excludeMaterials) => {
          setSelection((previous) => ({ ...previous, excludeMaterials }));
          args.onExcludeMaterialsChange(excludeMaterials);
        }}
        onManufacturersChange={(manufacturers) => {
          setSelection((previous) => ({ ...previous, manufacturers }));
          args.onManufacturersChange(manufacturers);
        }}
        onExcludeManufacturersChange={(excludeManufacturers) => {
          setSelection((previous) => ({ ...previous, excludeManufacturers }));
          args.onExcludeManufacturersChange(excludeManufacturers);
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
        onColourMatchChange={(colourMatch) => {
          setSelection((previous) => ({ ...previous, colourMatch }));
          args.onColourMatchChange(colourMatch);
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
    onMaterialsChange: fn(),
    onExcludeMaterialsChange: fn(),
    onManufacturersChange: fn(),
    onExcludeManufacturersChange: fn(),
    onRegionsChange: fn(),
    onExcludeRegionsChange: fn(),
    onVendorsChange: fn(),
    onExcludeVendorsChange: fn(),
    onDesignersChange: fn(),
    onExcludeDesignersChange: fn(),
    onShippedChange: fn(),
    onColoursChange: fn(),
    onColourMatchChange: fn(),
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
          p_exclude_profiles: excludeProfiles,
          p_materials: materials,
          p_exclude_materials: excludeMaterials,
          p_manufacturers: manufacturers,
          p_exclude_manufacturers: excludeManufacturers,
          p_regions: regions,
          p_exclude_regions: excludeRegions,
          p_vendors: vendors,
          p_exclude_vendors: excludeVendors,
          p_designers: designers,
          p_exclude_designers: excludeDesigners,
          p_shipped: shipped,
          p_cherry: cherry,
          p_colours: colours,
          p_colour_match: colourMatch,
        } = await request.json();
        const matching = examples.filter(
          (item) =>
            (!colours?.length ||
              matchesColours(
                colours.map(
                  ([system, code]) =>
                    (item.id === katLich.id &&
                      system === "Generic" &&
                      ["Purple", "Yellow"].includes(code)) ||
                    (item.id === wsMizu.id && system === "Generic" && code === "Blue"),
                ),
                colourMatch,
              )) &&
            (cherry === undefined || (item.profile === "WS") === cherry) &&
            (shipped === undefined || (item.shipped ?? false) === shipped) &&
            matchesSelection([item.profile], profiles, excludeProfiles) &&
            matchesSelection([item.material], materials, excludeMaterials) &&
            matchesSelection(
              item.manufacturer === null ? [] : [item.manufacturer],
              manufacturers,
              excludeManufacturers,
            ) &&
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
      http.get("https://explore.storybook.test/rest/v1/manufacturers", () =>
        HttpResponse.json([{ name: "GMK" }, { name: "Keyreative" }]),
      ),
      http.get("https://explore.storybook.test/rest/v1/colors", () =>
        HttpResponse.json([
          { system_name: "Generic", code: "Blue", hex: "#4169e1" },
          { system_name: "Generic", code: "Purple", hex: "#800080" },
          { system_name: "Generic", code: "Yellow", hex: null },
          { system_name: "RAL", code: "Purple", hex: "#663399" },
        ]),
      ),
      http.get("https://explore.storybook.test/rest/v1/regions", () =>
        HttpResponse.json([{ name: "Asia" }, { name: "Europe" }, { name: "United Kingdom" }]),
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

/**
 * Waits for a filter to load in the hidden sheet, before a story opens it. Storybook wraps clicks in
 * a synchronous `act`, after which React may never show options that were still loading.
 */
async function filterPrepared(canvas: ReturnType<typeof within>, label: string) {
  await canvas.findByLabelText(label, { selector: "[role=combobox]" });
}

export const ColourFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await waitFor(() => expect(canvas.getByRole("article", { name: "KAT Lich" })).toBeVisible());
    await filterPrepared(canvas, "Colours");
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    const field = await canvas.findByRole("combobox", { name: "Colours" });
    await userEvent.click(field);
    await waitFor(() => expect(canvas.getByRole("group", { name: "Generic" })).toBeVisible());
    await waitFor(() => expect(canvas.getByRole("group", { name: "RAL" })).toBeVisible());
    const generic = canvas.getByRole("group", { name: "Generic" });
    await userEvent.click(within(generic).getByRole("option", { name: "Purple" }));
    await userEvent.click(within(generic).getByRole("option", { name: "Blue" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.getByRole("article", { name: "WS Mizu" })).toBeVisible());
    await userEvent.click(canvas.getByRole("button", { name: "Match every selected colour" }));
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();

    await userEvent.click(canvas.getByRole("button", { name: "Exclude selected colours" }));
    await expect(args.onColourMatchChange).toHaveBeenLastCalledWith("exclude");
    await userEvent.click(field);
    await userEvent.click(
      within(canvas.getByRole("group", { name: "Generic" })).getByRole("option", { name: "Blue" }),
    );
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.getByRole("article", { name: "WS Mizu" })).toBeVisible());
    await expect(canvas.queryByRole("article", { name: "KAT Lich" })).not.toBeInTheDocument();
    await userEvent.click(canvas.getByRole("button", { name: "Clear Colours" }));
    await waitFor(() => expect(canvas.getByRole("article", { name: "KAT Lich" })).toBeVisible());
  },
});

export const Sorting = meta.story({
  play: async ({ canvas, userEvent, msw }) => {
    await waitFor(() => expect(canvas.getByRole("article", { name: "KAT Lich" })).toBeVisible());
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

/** Profiles can be left out by name, or all Cherry profiles at once. */
export const ProfileExclusion = meta.story({
  name: "Profile exclusion",
  play: async ({ canvas, userEvent, args }) => {
    await waitFor(() => expect(canvas.getByRole("article", { name: "WS Mizu" })).toBeVisible());
    await filterPrepared(canvas, "Profiles");
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await userEvent.click(await canvas.findByRole("button", { name: "Exclude Profiles" }));
    // Nothing is excluded yet, so every set stays.
    await waitFor(() => expect(canvas.getByRole("article", { name: "WS Mizu" })).toBeVisible());

    const anyCherry = canvas.getByRole("button", { name: "Any Cherry" });
    await userEvent.click(anyCherry);
    await waitFor(() =>
      expect(canvas.queryByRole("article", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await waitFor(() => expect(canvas.getByRole("article", { name: "KAT Lich" })).toBeVisible());
    await expect(canvas.getByRole("combobox", { name: "Profiles" })).toHaveValue("WS");

    // Changing mode keeps Cherry chosen, and shows only those sets instead.
    await userEvent.click(canvas.getByRole("button", { name: "Include Profiles" }));
    await waitFor(() => expect(canvas.getByRole("article", { name: "WS Mizu" })).toBeVisible());
    await waitFor(() =>
      expect(canvas.queryByRole("article", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
    await expect(anyCherry).toHaveAttribute("aria-pressed", "true");

    await userEvent.click(canvas.getByRole("button", { name: "Exclude Profiles" }));
    await userEvent.click(canvas.getByRole("combobox", { name: "Profiles" }));
    await userEvent.click(canvas.getByRole("option", { name: "KAT" }));
    await userEvent.keyboard("{Escape}");
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
    await expect(args.onProfilesChange).toHaveBeenLastCalledWith({
      profiles: ["WS", "KAT"],
      excludeProfiles: true,
      cherry: undefined,
    });
    await expect(anyCherry).toHaveAttribute("aria-pressed", "false");
  },
});

export const MaterialFiltering = meta.story({
  play: async ({ canvas, userEvent, args }) => {
    await waitFor(() => expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible());
    await filterPrepared(canvas, "Materials");
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    await waitFor(() => expect(canvas.getByRole("combobox", { name: "Materials" })).toBeVisible());
    await userEvent.click(canvas.getByRole("combobox", { name: "Materials" }));
    await userEvent.click(canvas.getByRole("option", { name: "PBT" }));
    await userEvent.keyboard("{Escape}");
    await waitFor(() => expect(canvas.getByRole("heading", { name: "KAT Lich" })).toBeVisible());
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "WS Mizu" })).not.toBeInTheDocument(),
    );
    await expect(args.onMaterialsChange).toHaveBeenLastCalledWith(["PBT"]);

    // Excluding keeps the choice, and shows the other sets instead.
    await userEvent.click(canvas.getByRole("button", { name: "Exclude Materials" }));
    await waitFor(() => expect(canvas.getByRole("heading", { name: "WS Mizu" })).toBeVisible());
    await waitFor(() =>
      expect(canvas.queryByRole("heading", { name: "KAT Lich" })).not.toBeInTheDocument(),
    );
    await expect(
      canvas.getByRole("button", { name: "Sort and filter" }),
    ).toHaveAccessibleDescription("Filters changed");
  },
});

export const FilterOptionsError = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.get("https://explore.storybook.test/rest/v1/regions", () =>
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
      http.get("https://explore.storybook.test/rest/v1/regions", () =>
        HttpResponse.json([{ name: "Europe" }]),
      ),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Retry" }));
    await expect(canvas.findByRole("combobox", { name: "Regions" })).resolves.toBeVisible();
  },
});

export const FilterOptionsRecovered = meta.story({
  beforeEach({ msw }) {
    msw.use(
      http.get("https://explore.storybook.test/rest/v1/regions", () =>
        HttpResponse.json({ message: "Unavailable" }, { status: 400 }),
      ),
    );
  },
  play: async ({ canvas, userEvent, msw }) => {
    // The options load once the page is idle, so they can fail before the sheet opens.
    await expect(
      canvas.findByText("Could not load regions.", {}, { timeout: 10_000 }),
    ).resolves.not.toBeVisible();
    msw.use(
      http.get("https://explore.storybook.test/rest/v1/regions", () =>
        HttpResponse.json([{ name: "Europe" }]),
      ),
    );
    await userEvent.click(canvas.getByRole("button", { name: "Sort and filter" }));
    // Prepared controls are found at once, while the sheet is still fading in.
    await waitFor(() => expect(canvas.getByRole("combobox", { name: "Regions" })).toBeVisible());
    await expect(canvas.queryByText("Could not load regions.")).not.toBeInTheDocument();
  },
});

export const DateSort = meta.story({
  args: { sortBy: "gb_launch", sortDir: "desc", groupBy: "none" },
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

const paginatedExamples = Array.from({ length: 25 }, (_, index) => ({
  ...examples[0],
  id: `pagination-${index}`,
  colorway: `Colourway ${index + 1}`,
  group_value: null,
  group_count: 25,
}));

const designerOccurrences = [
  ...paginatedExamples.slice(0, 24).map((keyset) => ({
    ...keyset,
    designers: ["Alice", "Zoe"],
    group_value: "Alice",
    group_count: 24,
  })),
  { ...paginatedExamples[0], designers: ["Alice", "Zoe"], group_value: "Zoe", group_count: 1 },
];

export const PaginatedDesignerGroups = meta.story({
  args: { tab: "archive", ...exploreSortDefaults.archive, groupBy: "designer" },
  beforeEach({ msw }) {
    msw.use(
      http.post(endpoint, ({ request }) => {
        const offset = Number(new URL(request.url).searchParams.get("offset") ?? 0);
        return HttpResponse.json(designerOccurrences.slice(offset, offset + 25));
      }),
    );
  },
  play: async ({ canvas, userEvent }) => {
    const first = await canvas.findByRole("link", { name: "KAT Colourway 1" });
    await expect(canvas.getByRole("heading", { name: "Alice (24)" })).toBeVisible();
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

export const NoMatches = meta.story({
  args: { materials: ["Aluminium"] },
  play: async ({ canvas }) => {
    await expect(canvas.findByRole("heading", { name: "No matching sets" })).resolves.toBeVisible();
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
