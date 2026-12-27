import { useSuspenseQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { colourValueSchema, type ColourMatch } from "#/routes/(keysets)/(explore)/-colour-filter";
import { exploreSortDefaults, type Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import {
  catalogueColourOptions,
  type ExploreSavedCategory,
} from "#/routes/(keysets)/(explore)/-queries";
import {
  CatalogueFilter,
  CatalogueFilterList,
  FilterBoundary,
  ProfileFilter,
  ShippingFilter,
  type ProfileSelection,
} from "#/routes/(keysets)/-components/catalogue-filter";
import * as filterCopy from "#/routes/(keysets)/-components/catalogue-filter/copy";
import {
  keysetGroupingOptions,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortOptions, type KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { FilterChip } from "#/shared/components/chip";
import { FilterControls } from "#/shared/components/filter-controls";
import * as controlsCopy from "#/shared/components/filter-controls/copy";
import { SortControls, type SortSelection } from "#/shared/components/sort-controls";
import { MdSymbol } from "#/shared/components/symbol";

const bem = BEMHelper("explore-filter-drawer");
const rootRouteApi = getRouteApi("__root__");

export interface ExploreFilterControlsProps extends SortSelection<KeysetSortBy> {
  tab: Tab;
  groupBy: KeysetGrouping;
  modified: boolean;
  onSortChange: (selection: SortSelection<KeysetSortBy>) => void;
  onGroupByChange: (groupBy: KeysetGrouping) => void;
  onResetSort: () => void;
  profiles?: Array<string>;
  excludeProfiles?: true;
  cherry?: boolean;
  onProfilesChange: (selection: ProfileSelection) => void;
  materials?: ReadonlyArray<string>;
  onMaterialsChange: (materials: ReadonlyArray<string> | undefined) => void;
  excludeMaterials?: boolean;
  onExcludeMaterialsChange: (exclude: boolean) => void;
  regions?: ReadonlyArray<string>;
  onRegionsChange: (regions: ReadonlyArray<string> | undefined) => void;
  excludeRegions?: boolean;
  onExcludeRegionsChange: (exclude: boolean) => void;
  vendors?: ReadonlyArray<string>;
  onVendorsChange: (vendors: ReadonlyArray<string> | undefined) => void;
  excludeVendors?: boolean;
  onExcludeVendorsChange: (exclude: boolean) => void;
  designers?: ReadonlyArray<string>;
  onDesignersChange: (designers: ReadonlyArray<string> | undefined) => void;
  excludeDesigners?: boolean;
  onExcludeDesignersChange: (exclude: boolean) => void;
  shipped?: boolean;
  onShippedChange: (shipped: boolean | undefined) => void;
  savedCategories?: ReadonlyArray<ExploreSavedCategory>;
  onSavedCategoryToggle: (category: ExploreSavedCategory) => void;
  colours?: ReadonlyArray<string>;
  onColoursChange: (colours: ReadonlyArray<string>) => void;
  colourMatch?: ColourMatch;
  onColourMatchChange: (match: ColourMatch) => void;
}

/** The filter sheet's content. It loads apart from the page; see `ExploreFilterDrawer`. */
export function ExploreFilterControls({
  tab,
  sortBy,
  sortDir,
  groupBy,
  modified,
  onSortChange,
  onGroupByChange,
  onResetSort,
  profiles,
  excludeProfiles,
  cherry,
  onProfilesChange,
  materials,
  onMaterialsChange,
  excludeMaterials,
  onExcludeMaterialsChange,
  regions,
  onRegionsChange,
  excludeRegions,
  onExcludeRegionsChange,
  vendors,
  onVendorsChange,
  excludeVendors,
  onExcludeVendorsChange,
  designers,
  onDesignersChange,
  excludeDesigners,
  onExcludeDesignersChange,
  shipped,
  onShippedChange,
  savedCategories,
  onSavedCategoryToggle,
  colours,
  onColoursChange,
  colourMatch,
  onColourMatchChange,
}: ExploreFilterControlsProps) {
  const { account } = rootRouteApi.useRouteContext();

  const defaults = exploreSortDefaults[tab];
  const sortOptions = keysetSortOptions.map((option) =>
    option.value === defaults.sortBy ? { ...option, defaultOrder: defaults.sortDir } : option,
  );

  return (
    <>
      <section {...bem({ element: "section" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.filters.sort.heading}</h2>
          <Button
            type="button"
            color="text"
            size="small"
            disabled={!modified}
            onClick={onResetSort}
          >
            {copy.filters.sort.reset}
          </Button>
        </div>
        <SortControls
          sortBy={sortBy}
          sortDir={sortDir}
          sortByLabel={sortCopy.sort.sortBy}
          orderLabel={sortCopy.sort.order}
          options={sortOptions}
          onChange={onSortChange}
          grouping={{
            label: sortCopy.grouping.label,
            value: groupBy,
            options: keysetGroupingOptions,
            onChange: onGroupByChange,
          }}
        />
      </section>
      <section {...bem({ element: "section" })}>
        <h2>{copy.filters.filter.heading}</h2>
        <CatalogueFilterList>
          {account && (
            <>
              <fieldset {...bem({ element: "chip-group" })}>
                <legend {...bem({ element: "filter-label" })}>{copy.filters.filter.saved}</legend>
                <div {...bem({ element: "chips" })}>
                  <FilterChip
                    type="button"
                    selected={savedCategories?.includes("favorites") ?? false}
                    icon={<MdSymbol>star</MdSymbol>}
                    onClick={() => onSavedCategoryToggle("favorites")}
                  >
                    {copy.filters.filter.favorites}
                  </FilterChip>
                  <FilterChip
                    type="button"
                    selected={savedCategories?.includes("bought") ?? false}
                    icon={<MdSymbol>shopping_cart</MdSymbol>}
                    onClick={() => onSavedCategoryToggle("bought")}
                  >
                    {copy.filters.filter.bought}
                  </FilterChip>
                </div>
              </fieldset>
              <hr aria-hidden="true" />
            </>
          )}
          <ProfileFilter
            profiles={profiles}
            excludeProfiles={excludeProfiles}
            cherry={cherry}
            onChange={onProfilesChange}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="materials"
            value={materials}
            onChange={onMaterialsChange}
            exclude={excludeMaterials}
            onExcludeChange={onExcludeMaterialsChange}
            icon={<MdSymbol>texture</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <ColourFilter
            colours={colours}
            onColoursChange={onColoursChange}
            colourMatch={colourMatch}
            onColourMatchChange={onColourMatchChange}
          />
          <hr aria-hidden="true" />
          <ShippingFilter shipped={shipped} onShippedChange={onShippedChange} />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="designers"
            value={designers}
            onChange={onDesignersChange}
            exclude={excludeDesigners}
            onExcludeChange={onExcludeDesignersChange}
            icon={<MdSymbol>person</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="regions"
            value={regions}
            onChange={onRegionsChange}
            exclude={excludeRegions}
            onExcludeChange={onExcludeRegionsChange}
            icon={<MdSymbol>public</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="vendors"
            value={vendors}
            onChange={onVendorsChange}
            exclude={excludeVendors}
            onExcludeChange={onExcludeVendorsChange}
            icon={<MdSymbol>store</MdSymbol>}
          />
        </CatalogueFilterList>
      </section>
    </>
  );
}

type ColourFilterProps = Pick<
  ExploreFilterControlsProps,
  "colours" | "onColoursChange" | "colourMatch" | "onColourMatchChange"
>;

function ColourFilter(props: ColourFilterProps) {
  return (
    <FilterBoundary label={copy.filters.filter.colours}>
      <ColourFilterData {...props} />
    </FilterBoundary>
  );
}

function ColourFilterData({
  colours = [],
  onColoursChange,
  colourMatch = "some",
  onColourMatchChange,
}: ColourFilterProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const result = useSuspenseQuery(catalogueColourOptions(supabase));
  useFetchErrorSnackbar({
    failed: result.isRefetchError,
    errorUpdatedAt: result.errorUpdatedAt,
    message: filterCopy.refreshError(copy.filters.filter.colours),
    retryLabel: filterCopy.retry,
    retry: result.refetch,
  });
  const known = new Set(result.data.map((option) => option.value));
  const unavailable = colours
    .filter((colour) => !known.has(colour))
    .map((colour) => {
      const [system, code] = v.parse(colourValueSchema, colour);
      return { value: colour, label: code, group: system, hex: null };
    });
  const options = [...result.data, ...unavailable].map(({ hex, ...option }) => ({
    ...option,
    icon: hex ? (
      <span {...bem({ element: "colour-swatch" })} style={{ backgroundColor: hex }} />
    ) : (
      <MdSymbol>format_color_fill</MdSymbol>
    ),
  }));
  return (
    <div {...bem({ element: "colour-filter" })}>
      <div {...bem({ element: "mode-group" })}>
        <h3 {...bem({ element: "filter-label" })}>{copy.filters.filter.colourMatch}</h3>
        <ButtonGroup variant="connected" size="small" aria-label={copy.filters.filter.colourMatch}>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>indeterminate_check_box</MdSymbol>}
            selected={colourMatch === "some"}
            aria-label={copy.filters.filter.someColoursLabel}
            onClick={() => onColourMatchChange("some")}
          >
            {copy.filters.filter.someColours}
          </Button>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>check_box</MdSymbol>}
            selected={colourMatch === "every"}
            aria-label={copy.filters.filter.everyColourLabel}
            onClick={() => onColourMatchChange("every")}
          >
            {copy.filters.filter.everyColour}
          </Button>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>block</MdSymbol>}
            selected={colourMatch === "exclude"}
            aria-label={copy.filters.filter.excludeColoursLabel}
            onClick={() => onColourMatchChange("exclude")}
          >
            {copy.filters.filter.excludeColours}
          </Button>
        </ButtonGroup>
      </div>
      <FilterControls
        label={copy.filters.filter.colours}
        options={options}
        value={colours}
        onChange={(next) => onColoursChange(next ?? [])}
        emptyText={colourMatch === "exclude" ? controlsCopy.none : controlsCopy.any}
      />
    </div>
  );
}
