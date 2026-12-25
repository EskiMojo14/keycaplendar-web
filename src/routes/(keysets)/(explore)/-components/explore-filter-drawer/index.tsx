import { QueryErrorResetBoundary, useSuspenseQuery } from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useEffect } from "react";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { colourValueSchema } from "#/routes/(keysets)/(explore)/-colour-filter";
import { exploreSortDefaults, type Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import {
  catalogueColourOptions,
  type ExploreSavedCategory,
} from "#/routes/(keysets)/(explore)/-queries";
import {
  CatalogueFilter,
  CatalogueFilterList,
  FilterError,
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
import { Badge, BadgedBox } from "#/shared/components/badge";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { FilterChip } from "#/shared/components/chip";
import { SideSheet } from "#/shared/components/side-sheet";
import { SortControls, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import { onPageIdle } from "#/shared/lib/on-page-idle";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import {
  selectModalOpen,
  selectModalPrepared,
  modalOpened,
  modalClosed,
  modalPrepared,
  modalToggled,
} from "#/shared/store/ui";

const bem = BEMHelper("explore-filter-drawer");
const rootRouteApi = getRouteApi("__root__");

export interface ExploreFilterDrawerProps extends SortSelection<KeysetSortBy> {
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
  everyColour?: boolean;
  onEveryColourChange: (every: boolean) => void;
}

interface ExploreFiltersActionProps {
  modified?: boolean;
  filtersModified?: boolean;
}

export function ExploreFiltersAction({
  modified = false,
  filtersModified = false,
}: ExploreFiltersActionProps) {
  const filtersOpen = useAppSelector((state) => selectModalOpen(state, "exploreFilters"));
  const filtersPrepared = useAppSelector((state) => selectModalPrepared(state, "exploreFilters"));
  const dispatch = useAppDispatch();
  const prepare = () => dispatch(modalPrepared("exploreFilters"));

  // A tap gives no warning before opening, so the controls render once the page is idle.
  useEffect(() => {
    if (filtersPrepared) return undefined;
    return onPageIdle(() => dispatch(modalPrepared("exploreFilters")));
  }, [dispatch, filtersPrepared]);

  return (
    <IconButton
      type="button"
      color="standard"
      aria-description={
        modified && filtersModified
          ? copy.filters.filter.sortAndFilterModified
          : modified
            ? copy.filters.sort.modified
            : filtersModified
              ? copy.filters.filter.modified
              : undefined
      }
      aria-haspopup="dialog"
      aria-expanded={filtersOpen}
      tooltip={copy.filters.label}
      tooltipOpts={{ placement: "bottom" }}
      icon={
        <BadgedBox badge={(modified || filtersModified) && <Badge />}>
          <MdSymbol>filter_list</MdSymbol>
        </BadgedBox>
      }
      onPointerEnter={prepare}
      onFocus={prepare}
      onPointerDown={prepare}
      onClick={() => dispatch(modalToggled("exploreFilters"))}
    />
  );
}

export function ExploreFilterDrawer({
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
  everyColour,
  onEveryColourChange,
}: ExploreFilterDrawerProps) {
  const { account } = rootRouteApi.useRouteContext();
  const filtersOpen = useAppSelector((state) => selectModalOpen(state, "exploreFilters"));
  // The filters button prepares the controls and their options ahead of opening.
  const filtersPrepared = useAppSelector((state) => selectModalPrepared(state, "exploreFilters"));
  // Grid cards move to their new columns; list rows only change width, so they keep the plain sheet animation.
  const dispatch = useAppDispatch();

  const defaults = exploreSortDefaults[tab];
  const sortOptions = keysetSortOptions.map((option) =>
    option.value === defaults.sortBy ? { ...option, defaultOrder: defaults.sortDir } : option,
  );

  return (
    <SideSheet
      open={filtersOpen}
      onOpenChange={(open) =>
        dispatch(open ? modalOpened("exploreFilters") : modalClosed("exploreFilters"))
      }
      title={copy.filters.label}
      preload={filtersPrepared}
    >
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
            icon={<MdSymbol>texture</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <ColourFilter
            colours={colours}
            onColoursChange={onColoursChange}
            everyColour={everyColour}
            onEveryColourChange={onEveryColourChange}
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
    </SideSheet>
  );
}

type ColourFilterProps = Pick<
  ExploreFilterDrawerProps,
  "colours" | "onColoursChange" | "everyColour" | "onEveryColourChange"
>;

function ColourFilter(props: ColourFilterProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => "colours"}
          errorComponent={ColoursError}
          onCatch={(error) => console.error("Could not load colour filters.", error)}
        >
          <Suspense fallback={<p>{filterCopy.loading(copy.filters.filter.colours)}</p>}>
            <ColourFilterData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ColoursError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.filter.colours} />;
}

function ColourFilterData({
  colours = [],
  onColoursChange,
  everyColour = false,
  onEveryColourChange,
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
            selected={!everyColour}
            aria-label={copy.filters.filter.someColoursLabel}
            onClick={() => onEveryColourChange(false)}
          >
            {copy.filters.filter.someColours}
          </Button>
          <Button
            type="button"
            color="tonal"
            icon={<MdSymbol>check_box</MdSymbol>}
            selected={everyColour}
            aria-label={copy.filters.filter.everyColourLabel}
            onClick={() => onEveryColourChange(true)}
          >
            {copy.filters.filter.everyColour}
          </Button>
        </ButtonGroup>
      </div>
      <AutocompleteField
        variant="outlined"
        label={copy.filters.filter.colours}
        options={options}
        multiple
        value={colours}
        onValueChange={onColoursChange}
      />
      <Button
        type="button"
        size="small"
        color="text"
        disabled={!colours.length}
        onClick={() => onColoursChange([])}
      >
        {copy.filters.filter.clearColours}
      </Button>
    </div>
  );
}
