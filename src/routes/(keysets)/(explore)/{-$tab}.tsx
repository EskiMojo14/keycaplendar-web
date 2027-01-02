import { noop } from "@tanstack/react-query";
import { createFileRoute, stripSearchParams } from "@tanstack/react-router";
import * as v from "valibot";

import {
  defaultKeysetGrouping,
  keysetGroupingSchema,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortBySchema } from "#/routes/(keysets)/-components/keyset-sort";
import { MdSymbol } from "#/shared/components/symbol";
import { InternalLinkTab, TabNav } from "#/shared/components/tabs";
import { Wordmark } from "#/shared/components/wordmark";
import { preventSharedCaching } from "#/shared/lib/html-cache";
import { keysetSeedPalettes } from "#/shared/lib/keysets";
import { pageMetadata } from "#/shared/lib/metadata";
import { paletteHeadLinks } from "#/shared/lib/palette/palette-link";
import { savedColorStyle } from "#/shared/lib/palette/saved-color-style";
import { getQueryDataForRender } from "#/shared/lib/query";
import { sortDirSchema } from "#/shared/lib/sort";
import { parseParams } from "#/utils/route";

import { colourValueSchema } from "./-colour-filter";
import { ExploreContent } from "./-components/explore-content";
import { ExploreFiltersAction } from "./-components/explore-filters-action";
import { defaultExploreSortDir, exploreSortDefaults, panelId, tabsSchema } from "./-constants";
import * as copy from "./-copy";
import { exploreKeysetsOptions } from "./-queries";

import catalogueFilterCss from "#/routes/(keysets)/-components/catalogue-filter/index.css?url";
import resultsCss from "#/routes/(keysets)/-components/keyset-results/index.css?url";
import filterControlsCss from "#/shared/components/filter-controls/index.css?url";
import exploreCss from "./-components/explore-content/index.css?url";
import exploreFiltersCss from "./-components/explore-filter-drawer/index.css?url";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});
const parseExploreParams = parseParams(paramsSchema);
const filterSelectionSchema = v.pipe(
  v.array(v.string()),
  v.transform((values) => {
    const selection = [...new Set(values.filter((value) => value.trim().length > 0))];
    // Nothing chosen is no filter, rather than one that matches no sets.
    return selection.length ? selection : undefined;
  }),
);
const colourSelectionSchema = v.pipe(
  v.array(
    v.pipe(
      v.string(),
      v.check((value) => v.safeParse(colourValueSchema, value).success),
      v.transform((value) => JSON.stringify(v.parse(colourValueSchema, value))),
    ),
  ),
  v.transform((values) => [...new Set(values)]),
);
const searchSchema = v.looseObject({
  sortBy: v.fallback(v.optional(keysetSortBySchema), undefined),
  sortDir: v.optional(sortDirSchema),
  groupBy: v.fallback(v.optional(keysetGroupingSchema), undefined),
  profiles: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeProfiles: v.fallback(v.optional(v.literal(true)), undefined),
  cherry: v.fallback(v.optional(v.boolean()), undefined),
  materials: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeMaterials: v.fallback(v.optional(v.literal(true)), undefined),
  manufacturers: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeManufacturers: v.fallback(v.optional(v.literal(true)), undefined),
  regions: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeRegions: v.fallback(v.optional(v.literal(true)), undefined),
  vendors: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeVendors: v.fallback(v.optional(v.literal(true)), undefined),
  designers: v.fallback(v.optional(filterSelectionSchema), undefined),
  excludeDesigners: v.fallback(v.optional(v.literal(true)), undefined),
  shipped: v.fallback(v.optional(v.boolean()), undefined),
  colours: v.fallback(v.optional(colourSelectionSchema), undefined),
  colourMatch: v.fallback(v.optional(v.picklist(["every", "exclude"])), undefined),
});

export const Route = createFileRoute("/(keysets)/(explore)/{-$tab}")({
  params: {
    parse: (params) => parseExploreParams(params),
  },
  validateSearch: searchSchema,
  search: { middlewares: [stripSearchParams(v.getDefaults(searchSchema))] },
  loaderDeps: ({ search }) => ({
    sortBy: search.sortBy,
    sortDir: search.sortDir,
    groupBy: search.groupBy,
    profiles: search.profiles,
    excludeProfiles: search.excludeProfiles,
    cherry: search.cherry,
    materials: search.materials,
    excludeMaterials: search.excludeMaterials,
    manufacturers: search.manufacturers,
    excludeManufacturers: search.excludeManufacturers,
    regions: search.regions,
    excludeRegions: search.excludeRegions,
    vendors: search.vendors,
    excludeVendors: search.excludeVendors,
    designers: search.designers,
    excludeDesigners: search.excludeDesigners,
    shipped: search.shipped,
    colours: search.colours,
    colourMatch: search.colourMatch,
  }),
  loader: async ({ context: { queryClient, supabase, account }, params, deps, preload }) => {
    const tab = params.tab ?? "calendar";
    const sortBy = deps.sortBy ?? exploreSortDefaults[tab].sortBy;
    const sortDir = deps.sortDir ?? defaultExploreSortDir(tab, sortBy);
    const groupBy = deps.groupBy ?? defaultKeysetGrouping(sortBy);
    const options = exploreKeysetsOptions({
      supabase,
      accountId: account?.id ?? null,
      tab,
      sort: { sortBy, sortDir },
      groupBy,
      profiles: deps.profiles,
      materials: deps.materials,
      manufacturers: deps.manufacturers,
      regions: deps.regions,
      vendors: deps.vendors,
      designers: deps.designers,
      shipped: deps.shipped,
      cherry: deps.cherry,
      excludeProfiles: deps.excludeProfiles,
      excludeMaterials: deps.excludeMaterials,
      excludeManufacturers: deps.excludeManufacturers,
      excludeDesigners: deps.excludeDesigners,
      excludeRegions: deps.excludeRegions,
      excludeVendors: deps.excludeVendors,
      colours: deps.colours,
      colourMatch: deps.colourMatch,
    });
    // Navigations adopt in-flight preloads, so browser loads must not wait for results.
    // The results boundary shows its loading indicator instead of keeping the previous tab visible.
    if (typeof window !== "undefined" && preload) {
      void queryClient.infiniteQuery({ ...options, staleTime: "static" }).catch(noop);
    }
    const keysets =
      typeof window !== "undefined"
        ? getQueryDataForRender(queryClient, options.queryKey)
        : await queryClient
            .infiniteQuery({ ...options, staleTime: "static" })
            .catch((error: unknown) => {
              console.error("Could not preload Explore sets.", error);
              // The results boundary retries in the browser, so later visitors must not share this render.
              preventSharedCaching();
              return undefined;
            });
    const palettes = keysetSeedPalettes(
      keysets?.pages.flatMap((page) => page.entries.map(({ keyset }) => keyset)) ?? [],
    );
    return { palettes: palettes };
  },
  head: ({ params: { tab = "calendar" }, loaderData, matches }) => {
    const canonicalPath = tab === "calendar" ? "/" : `/${tab}`;
    const metadata = pageMetadata({ ...copy.metadata[tab], canonicalPath });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: exploreCss },
        { rel: "stylesheet", href: exploreFiltersCss },
        { rel: "stylesheet", href: catalogueFilterCss },
        { rel: "stylesheet", href: filterControlsCss },
        { rel: "stylesheet", href: resultsCss },
        ...paletteHeadLinks(loaderData?.palettes, savedColorStyle(matches)),
      ],
    };
  },
  staticData: {
    pane: true,
    contentWidth: "wide",
    appBar: {
      title: <Wordmark />,
      actions: <ExploreFilters />,
      tabs: <ExploreTabs />,
      updatesLink: true,
    },
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function ExploreTabs() {
  const search = Route.useSearch();
  return (
    <TabNav aria-label={copy.tabs.label} panelId={panelId} responsive>
      {tabsSchema.options.map((option) => (
        <InternalLinkTab
          key={option}
          to="/{-$tab}"
          from="/{-$tab}"
          search={search}
          params={({ tab: currTab }) => ({
            tab: option === "calendar" && currTab === undefined ? undefined : option,
          })}
          data-tabs-alias={option === "calendar" ? "/" : undefined}
          data-icon-motion={
            option === "previous" || option === "timeline" || option === "archive"
              ? option
              : undefined
          }
          icon={
            <>
              <MdSymbol registered canFill={copy.tabs.tab[option].canFill}>
                {copy.tabs.tab[option].icon}
              </MdSymbol>
              {option === "previous" && <MdSymbol canFill={false}>history</MdSymbol>}
            </>
          }
        >
          {copy.tabs.tab[option].label}
        </InternalLinkTab>
      ))}
    </TabNav>
  );
}

function useExploreSort() {
  const { tab = "calendar" } = Route.useParams();
  const defaults = exploreSortDefaults[tab];
  const search = Route.useSearch();
  const sortBy = search.sortBy ?? defaults.sortBy;
  const defaultSortDir = defaultExploreSortDir(tab, sortBy);
  const { sortDir = defaultSortDir, groupBy = defaultKeysetGrouping(sortBy) } = search;
  const modified =
    sortBy !== defaults.sortBy ||
    sortDir !== defaults.sortDir ||
    groupBy !== defaultKeysetGrouping(defaults.sortBy);

  return { tab, defaults, sortBy, sortDir, groupBy, modified };
}

// oxlint-disable-next-line react/only-export-components
function ExploreFilters() {
  const { modified } = useExploreSort();
  const {
    profiles,
    excludeProfiles,
    cherry,
    materials,
    excludeMaterials,
    manufacturers,
    excludeManufacturers,
    regions,
    excludeRegions,
    vendors,
    excludeVendors,
    designers,
    excludeDesigners,
    shipped,
    colours,
    colourMatch,
  } = Route.useSearch();
  const filtersModified =
    profiles !== undefined ||
    cherry !== undefined ||
    materials !== undefined ||
    manufacturers !== undefined ||
    regions !== undefined ||
    vendors !== undefined ||
    designers !== undefined ||
    excludeProfiles !== undefined ||
    excludeMaterials !== undefined ||
    excludeManufacturers !== undefined ||
    excludeRegions !== undefined ||
    excludeVendors !== undefined ||
    excludeDesigners !== undefined ||
    shipped !== undefined ||
    Boolean(colours?.length) ||
    colourMatch !== undefined;
  return <ExploreFiltersAction modified={modified} filtersModified={filtersModified} />;
}

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { defaults, ...selection } = useExploreSort();
  const navigate = Route.useNavigate();
  const {
    profiles,
    excludeProfiles,
    cherry,
    materials,
    excludeMaterials,
    manufacturers,
    excludeManufacturers,
    regions,
    excludeRegions,
    vendors,
    excludeVendors,
    designers,
    excludeDesigners,
    shipped,
    colours,
    colourMatch,
  } = Route.useSearch();

  return (
    <ExploreContent
      {...selection}
      profiles={profiles}
      excludeProfiles={excludeProfiles}
      cherry={cherry}
      materials={materials}
      excludeMaterials={excludeMaterials}
      manufacturers={manufacturers}
      excludeManufacturers={excludeManufacturers}
      regions={regions}
      excludeRegions={excludeRegions}
      vendors={vendors}
      excludeVendors={excludeVendors}
      designers={designers}
      excludeDesigners={excludeDesigners}
      shipped={shipped}
      colours={colours}
      colourMatch={colourMatch}
      onColoursChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, colours: next.length ? [...next] : undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update colour filters.", error));
      }}
      onColourMatchChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, colourMatch: next === "some" ? undefined : next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update colour filter mode.", error));
      }}
      onShippedChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, shipped: next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update shipping filter.", error));
      }}
      onProfilesChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, ...next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update profile filters.", error));
      }}
      onMaterialsChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, materials: next ? [...next] : undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update material filters.", error));
      }}
      onExcludeMaterialsChange={(next) => {
        void navigate({
          search: (previous) => ({
            ...previous,
            excludeMaterials: next ? true : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) =>
          console.error("Could not update material filter mode.", error),
        );
      }}
      onManufacturersChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, manufacturers: next ? [...next] : undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) =>
          console.error("Could not update manufacturer filters.", error),
        );
      }}
      onExcludeManufacturersChange={(next) => {
        void navigate({
          search: (previous) => ({
            ...previous,
            excludeManufacturers: next ? true : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) =>
          console.error("Could not update manufacturer filter mode.", error),
        );
      }}
      onRegionsChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, regions: next ? [...next] : undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update region filters.", error));
      }}
      onExcludeRegionsChange={(next) => {
        void navigate({
          search: (previous) => ({
            ...previous,
            excludeRegions: next ? true : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update region filter mode.", error));
      }}
      onVendorsChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, vendors: next ? [...next] : undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update vendor filters.", error));
      }}
      onExcludeVendorsChange={(next) => {
        void navigate({
          search: (previous) => ({
            ...previous,
            excludeVendors: next ? true : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update vendor filter mode.", error));
      }}
      onDesignersChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, designers: next ? [...next] : undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update designer filters.", error));
      }}
      onExcludeDesignersChange={(next) => {
        void navigate({
          search: (previous) => ({
            ...previous,
            excludeDesigners: next ? true : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) =>
          console.error("Could not update designer filter mode.", error),
        );
      }}
      onSortChange={(next) => {
        const nextDefaultSortDir = defaultExploreSortDir(selection.tab, next.sortBy);
        void navigate({
          search: (previous) => ({
            ...previous,
            sortBy: next.sortBy === defaults.sortBy ? undefined : next.sortBy,
            sortDir: next.sortDir === nextDefaultSortDir ? undefined : next.sortDir,
            groupBy:
              (previous.sortBy ?? defaults.sortBy) === next.sortBy ? previous.groupBy : undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update the sort order.", error));
      }}
      onGroupByChange={(next) => {
        void navigate({
          search: (previous) => ({ ...previous, groupBy: next }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update grouping.", error));
      }}
      onResetSort={() => {
        void navigate({
          search: (previous) => ({
            ...previous,
            sortBy: undefined,
            sortDir: undefined,
            groupBy: undefined,
          }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not reset the sort order.", error));
      }}
    />
  );
}
