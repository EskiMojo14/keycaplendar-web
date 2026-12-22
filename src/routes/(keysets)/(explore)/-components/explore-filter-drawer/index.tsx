import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense } from "react";
import BEMHelper from "react-bem-helper";
import * as v from "valibot";

import { colourValueSchema } from "#/routes/(keysets)/(explore)/-colour-filter";
import { exploreSortDefaults, type Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import {
  catalogueFilterOptions,
  catalogueColourOptions,
  type ExploreSavedCategory,
  type FilterKind,
} from "#/routes/(keysets)/(explore)/-queries";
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
import { FilterControls } from "#/shared/components/filter-controls";
import { useView } from "#/shared/components/prefs/context";
import { SideSheet } from "#/shared/components/side-sheet";
import { SortControls, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { CherriesSymbol } from "#/shared/components/symbol/cherries";
import { ShippingOffSymbol } from "#/shared/components/symbol/shipping-off";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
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
  profiles?: ReadonlyArray<string>;
  onProfilesChange: (profiles: ReadonlyArray<string> | undefined) => void;
  cherry?: boolean;
  onCherryChange: (cherry: boolean) => void;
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
  const dispatch = useAppDispatch();
  const prepare = () => dispatch(modalPrepared("exploreFilters"));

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
  onProfilesChange,
  cherry,
  onCherryChange,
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
  // Reaching for the filters button renders the controls and loads their options ahead of opening.
  const filtersPrepared = useAppSelector((state) => selectModalPrepared(state, "exploreFilters"));
  // Grid cards move to their new columns; list rows only change width, so they keep the plain sheet animation.
  const { view } = useView();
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
      animateLayout={view === "card"}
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
        </div>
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
          <Suspense fallback={<p>{copy.filters.filter.loading(copy.filters.filter.colours)}</p>}>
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
    message: copy.filters.filter.refreshError(copy.filters.filter.colours),
    retryLabel: copy.filters.filter.retry,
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

const filterErrors = {
  designers: DesignersError,
  materials: MaterialsError,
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
  exclude?: boolean;
  onExcludeChange?: (exclude: boolean) => void;
  icon?: React.ReactNode;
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

function MaterialsError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.filter.materials} />;
}

function DesignersError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.filter.designers} />;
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
  exclude = false,
  onExcludeChange,
  icon,
}: CatalogueFilterProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const label = copy.filters.filter[kind];
  const result = useSuspenseQuery(catalogueFilterOptions(supabase, kind));
  useFetchErrorSnackbar({
    failed: result.isRefetchError,
    errorUpdatedAt: result.errorUpdatedAt,
    message: copy.filters.filter.refreshError(label),
    retryLabel: copy.filters.filter.retry,
    retry: result.refetch,
  });
  const selected =
    cherry && value === undefined
      ? result.data
          .filter((option) => "cherry" in option && option.cherry)
          .map((option) => option.value)
      : value;
  const controlSelection = mapFilterSelection(selected, exclude);
  const knownValues = new Set(result.data.map((option) => option.value));
  const unavailable = selected?.filter((item) => !knownValues.has(item)) ?? [];
  const options = [...result.data, ...unavailable.map((item) => ({ value: item, label: item }))];
  return (
    <>
      {onExcludeChange && (
        <div {...bem({ element: "mode-group" })}>
          <h3 {...bem({ element: "filter-label" })}>{label}</h3>
          <ButtonGroup
            variant="connected"
            size="small"
            aria-label={copy.filters.filter.selectionMode(label)}
          >
            <Button
              type="button"
              color="tonal"
              aria-label={copy.filters.filter.includeMode(label)}
              icon={<MdSymbol>check_circle</MdSymbol>}
              selected={!exclude}
              onClick={() => onExcludeChange(false)}
            >
              {copy.filters.filter.include}
            </Button>
            <Button
              type="button"
              color="tonal"
              aria-label={copy.filters.filter.excludeMode(label)}
              icon={<MdSymbol>block</MdSymbol>}
              selected={exclude}
              onClick={() => onExcludeChange(true)}
            >
              {copy.filters.filter.exclude}
            </Button>
          </ButtonGroup>
        </div>
      )}
      <FilterControls
        label={label}
        options={options}
        value={controlSelection}
        onChange={(next) => onChange(mapFilterSelection(next, exclude))}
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

function mapFilterSelection(
  selection: ReadonlyArray<string> | undefined,
  exclude: boolean,
): ReadonlyArray<string> | undefined {
  if (!exclude) return selection;
  if (selection === undefined) return [];
  if (selection.length === 0) return undefined;
  return selection;
}
