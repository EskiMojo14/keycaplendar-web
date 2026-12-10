import {
  QueryErrorResetBoundary,
  queryOptions,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useEffect } from "react";
import BEMHelper from "react-bem-helper";

import { exploreSortDefaults, type Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import type { ExploreSavedCategory } from "#/routes/(keysets)/(explore)/-queries";
import {
  keysetGroupingOptions,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortOptions, type KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { FilterChip } from "#/shared/components/chip";
import { FilterControls } from "#/shared/components/filter-controls";
import { SideSheet } from "#/shared/components/side-sheet";
import { SortControls, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { CherriesSymbol } from "#/shared/components/symbol/cherries";
import { ShippingOffSymbol } from "#/shared/components/symbol/shipping-off";
import type { createClient } from "#/shared/lib/supabase";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import {
  exploreFiltersOpenChanged,
  exploreFiltersToggled,
  selectExploreFiltersOpen,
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
  profiles?: ReadonlyArray<string>;
  onProfilesChange: (profiles: ReadonlyArray<string> | undefined) => void;
  cherry?: boolean;
  onCherryChange: (cherry: boolean) => void;
  regions?: ReadonlyArray<string>;
  onRegionsChange: (regions: ReadonlyArray<string> | undefined) => void;
  vendors?: ReadonlyArray<string>;
  onVendorsChange: (vendors: ReadonlyArray<string> | undefined) => void;
  shipped?: boolean;
  onShippedChange: (shipped: boolean | undefined) => void;
  savedCategories?: ReadonlyArray<ExploreSavedCategory>;
  onSavedCategoryToggle: (category: ExploreSavedCategory) => void;
}

interface ExploreFiltersActionProps {
  modified?: boolean;
  filtersModified?: boolean;
}

export function ExploreFiltersAction({
  modified = false,
  filtersModified = false,
}: ExploreFiltersActionProps) {
  const filtersOpen = useAppSelector(selectExploreFiltersOpen);
  const dispatch = useAppDispatch();

  return (
    <IconButton
      type="button"
      color="standard"
      aria-label={copy.filters.label}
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
      onClick={() => dispatch(exploreFiltersToggled())}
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
  onProfilesChange,
  cherry,
  onCherryChange,
  regions,
  onRegionsChange,
  vendors,
  onVendorsChange,
  shipped,
  onShippedChange,
  savedCategories,
  onSavedCategoryToggle,
}: ExploreFilterDrawerProps) {
  const { account } = rootRouteApi.useRouteContext();
  const filtersOpen = useAppSelector(selectExploreFiltersOpen);
  const dispatch = useAppDispatch();

  useEffect(
    () => () => {
      dispatch(exploreFiltersOpenChanged(false));
    },
    [dispatch],
  );
  const defaults = exploreSortDefaults[tab];
  const sortOptions = keysetSortOptions.map((option) =>
    option.value === defaults.sortBy ? { ...option, defaultOrder: defaults.sortDir } : option,
  );

  return (
    <SideSheet
      open={filtersOpen}
      onOpenChange={(open) => dispatch(exploreFiltersOpenChanged(open))}
      title={copy.filters.label}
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
        {filtersOpen && (
          <div {...bem({ element: "filters" })}>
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
            <fieldset {...bem({ element: "chip-group" })}>
              <legend {...bem({ element: "filter-label" })}>{copy.filters.filter.shipping}</legend>
              <div {...bem({ element: "chips" })}>
                <FilterChip
                  type="button"
                  selected={shipped === true}
                  icon={<MdSymbol>local_shipping</MdSymbol>}
                  onClick={() => onShippedChange(shipped === true ? undefined : true)}
                >
                  {copy.filters.filter.shipped}
                </FilterChip>
                <FilterChip
                  type="button"
                  selected={shipped === false}
                  icon={<ShippingOffSymbol />}
                  onClick={() => onShippedChange(shipped === false ? undefined : false)}
                >
                  {copy.filters.filter.unshipped}
                </FilterChip>
              </div>
            </fieldset>
            <hr aria-hidden="true" />
            <CatalogueFilter
              kind="profiles"
              value={profiles}
              onChange={onProfilesChange}
              cherry={cherry}
              onCherryChange={onCherryChange}
              icon={<MdSymbol>keyboard_keys</MdSymbol>}
            />
            <hr aria-hidden="true" />
            <CatalogueFilter
              kind="regions"
              value={regions}
              onChange={onRegionsChange}
              icon={<MdSymbol>public</MdSymbol>}
            />
            <hr aria-hidden="true" />
            <CatalogueFilter
              kind="vendors"
              value={vendors}
              onChange={onVendorsChange}
              icon={<MdSymbol>store</MdSymbol>}
            />
          </div>
        )}
      </section>
    </SideSheet>
  );
}

type FilterKind = "profiles" | "regions" | "vendors";

const filterErrors = {
  profiles: ProfilesError,
  regions: RegionsError,
  vendors: VendorsError,
};

interface CatalogueFilterProps {
  kind: FilterKind;
  value?: ReadonlyArray<string>;
  onChange: (value: ReadonlyArray<string> | undefined) => void;
  cherry?: boolean;
  onCherryChange?: (cherry: boolean) => void;
  icon?: React.ReactNode;
}

function filterOptions(supabase: ReturnType<typeof createClient>, kind: FilterKind) {
  return queryOptions({
    queryKey: ["explore-filter-options", kind],
    queryFn: async ({ signal }) => {
      if (kind === "profiles") {
        const { data, error } = await supabase
          .from("profiles")
          .select("name, cherry")
          .order("name")
          .abortSignal(signal);
        if (error) {
          if (!signal.aborted) console.error("Could not load profiles.", error);
          throw error;
        }
        return data.map(({ name, cherry }) => ({ value: name, label: name, cherry }));
      }
      const { data, error } = await supabase
        .rpc(kind === "regions" ? "listing_regions" : "listing_vendors")
        .abortSignal(signal);
      if (error) {
        if (!signal.aborted) console.error(`Could not load ${kind}.`, error);
        throw error;
      }
      return data.map((name) => ({ value: name, label: name }));
    },
  });
}

function CatalogueFilter(props: CatalogueFilterProps) {
  const label = copy.filters.filter[props.kind];
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => props.kind}
          errorComponent={filterErrors[props.kind]}
          onCatch={(error) => console.error(`Could not load ${props.kind} filters.`, error)}
        >
          <Suspense fallback={<p>{copy.filters.filter.loading(label)}</p>}>
            <CatalogueFilterData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ProfilesError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.filter.profiles} />;
}

function RegionsError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.filter.regions} />;
}

function VendorsError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.filter.vendors} />;
}

interface FilterErrorProps {
  reset: () => void;
  label: string;
}

function FilterError({ reset, label }: FilterErrorProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <div>
      <p>{copy.filters.filter.error(label)}</p>
      <Button
        color="text"
        onClick={() => {
          queryReset.reset();
          reset();
        }}
      >
        {copy.filters.filter.retry}
      </Button>
    </div>
  );
}

function CatalogueFilterData({
  kind,
  value,
  onChange,
  cherry,
  onCherryChange,
  icon,
}: CatalogueFilterProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const label = copy.filters.filter[kind];
  const result = useSuspenseQuery(filterOptions(supabase, kind));
  useFetchErrorSnackbar(
    result.isRefetchError,
    result.errorUpdatedAt,
    copy.filters.filter.refreshError(label),
    copy.filters.filter.retry,
    result.refetch,
  );
  const selected =
    cherry && value === undefined
      ? result.data
          .filter((option) => "cherry" in option && option.cherry)
          .map((option) => option.value)
      : value;
  const knownValues = new Set(result.data.map((option) => option.value));
  const unavailable = selected?.filter((item) => !knownValues.has(item)) ?? [];
  const options = [...result.data, ...unavailable.map((item) => ({ value: item, label: item }))];
  return (
    <>
      <FilterControls
        label={label}
        options={options}
        value={selected}
        onChange={onChange}
        icon={icon}
      />
      {kind === "profiles" && onCherryChange && (
        <Button
          type="button"
          size="small"
          color="tonal"
          icon={<CherriesSymbol />}
          selected={Boolean(cherry)}
          onClick={() => onCherryChange(!cherry)}
        >
          {copy.filters.filter.anyCherry}
        </Button>
      )}
    </>
  );
}
