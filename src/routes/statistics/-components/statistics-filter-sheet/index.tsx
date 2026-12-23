import { QueryErrorResetBoundary, useSuspenseQuery } from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useState } from "react";
import BEMHelper from "react-bem-helper";

import {
  CatalogueFilter,
  CatalogueFilterList,
  FilterError,
  ShippingFilter,
} from "#/routes/(keysets)/-components/catalogue-filter";
import * as filterCopy from "#/routes/(keysets)/-components/catalogue-filter/copy";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import {
  statisticsGroupBySchema,
  statisticsYears,
  type StatisticsGroupBy,
  type StatisticsYearBounds,
  type TimelineCategory,
} from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import { statisticsYearBoundsOptions, type StatisticsFilters } from "#/routes/statistics/-queries";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { SideSheet } from "#/shared/components/side-sheet";
import { RangeSlider } from "#/shared/components/slider";
import { MdSymbol } from "#/shared/components/symbol";
import { AutocompleteField } from "#/shared/components/text-field/autocomplete-field";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen, selectModalPrepared } from "#/shared/store/ui";

const bem = BEMHelper("statistics-filter-sheet");
const rootRouteApi = getRouteApi("__root__");

const timelineCategories = ["gb", "ic"] as const satisfies ReadonlyArray<TimelineCategory>;

const groupByOptions = statisticsGroupBySchema.options.map((value) => ({
  value,
  label: copy.filters.groupBy.options[value],
}));

/** The chosen years. A year at the catalogue's bounds is `undefined`, so every year is the default. */
export interface ChosenYears {
  from?: number;
  to?: number;
}

interface YearsFieldProps {
  years: ChosenYears;
  onYearsChange: (years: ChosenYears) => void;
}

function YearsField(props: YearsFieldProps) {
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() => "years"}
          errorComponent={YearsError}
          onCatch={(error) => console.error("Could not load statistics years.", error)}
        >
          <Suspense fallback={<p>{filterCopy.loading(copy.filters.years.heading)}</p>}>
            <YearsFieldData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function YearsError({ reset }: ErrorComponentProps) {
  return <FilterError reset={reset} label={copy.filters.years.heading} />;
}

function YearsFieldData({ years, onYearsChange }: YearsFieldProps) {
  const { supabase } = rootRouteApi.useRouteContext();
  const result = useSuspenseQuery(statisticsYearBoundsOptions(supabase));
  useFetchErrorSnackbar({
    failed: result.isRefetchError,
    errorUpdatedAt: result.errorUpdatedAt,
    message: filterCopy.refreshError(copy.filters.years.heading),
    retryLabel: filterCopy.retry,
    retry: result.refetch,
  });
  const value = statisticsYears(years, result.data);
  // A slider needs a range, and there's nothing to choose between within one year.
  if (result.data.min === result.data.max) {
    return <p {...bem({ element: "years" })}>{copy.filters.years.range(...value)}</p>;
  }
  return <YearsSlider years={value} bounds={result.data} onYearsChange={onYearsChange} />;
}

interface YearsSliderProps {
  years: [number, number];
  bounds: StatisticsYearBounds;
  onYearsChange: (years: ChosenYears) => void;
}

const yearFormat = { useGrouping: false } satisfies Intl.NumberFormatOptions;

// Dragging changes a draft, so statistics reload once rather than for every year passed.
function YearsSlider({ years, bounds, onYearsChange }: YearsSliderProps) {
  const [draft, setDraft] = useState(years);
  const [committed, setCommitted] = useState(years);
  // A new value from outside, such as Reset, replaces the draft. Remounting instead would lose
  // the thumb's focus while the keyboard moves it.
  if (committed[0] !== years[0] || committed[1] !== years[1]) {
    setCommitted(years);
    setDraft(years);
  }
  return (
    <>
      <output {...bem({ element: "years" })} aria-hidden="true">
        {copy.filters.years.range(...draft)}
      </output>
      <RangeSlider
        aria-label={copy.filters.years.heading}
        thumbLabels={[copy.filters.years.first, copy.filters.years.last]}
        value={draft}
        minValue={bounds.min}
        maxValue={bounds.max}
        step={1}
        formatOptions={yearFormat}
        onValueChange={setDraft}
        onValueChangeFinished={(next) => {
          if (next[0] === years[0] && next[1] === years[1]) return;
          onYearsChange({
            from: next[0] > bounds.min ? next[0] : undefined,
            to: next[1] < bounds.max ? next[1] : undefined,
          });
        }}
      />
    </>
  );
}

export interface StatisticsFilterSheetProps {
  /** The chosen first and last years, if any. */
  years: ChosenYears;
  /** Called once a change is finished, such as when the user releases a thumb. */
  onYearsChange: (years: ChosenYears) => void;
  /** Whether timelines count group buys or interest checks. Leave out on other tabs. */
  timeline?: TimelineCategory;
  onTimelineChange: (timeline: TimelineCategory) => void;
  /** Leave out on tabs without a breakdown. */
  groupBy?: StatisticsGroupBy;
  onGroupByChange: (groupBy: StatisticsGroupBy) => void;
  filters: StatisticsFilters;
  /** Receives only the filters that changed. */
  onFiltersChange: (filters: StatisticsFilters) => void;
  modified: boolean;
  onReset: () => void;
}

export function StatisticsFilterSheet({
  years,
  onYearsChange,
  timeline,
  onTimelineChange,
  groupBy,
  onGroupByChange,
  filters,
  onFiltersChange,
  modified,
  onReset,
}: StatisticsFilterSheetProps) {
  const open = useAppSelector((state) => selectModalOpen(state, "statisticsFilters"));
  const prepared = useAppSelector((state) => selectModalPrepared(state, "statisticsFilters"));
  const dispatch = useAppDispatch();
  return (
    <SideSheet
      open={open}
      onOpenChange={(next) =>
        dispatch(next ? modalOpened("statisticsFilters") : modalClosed("statisticsFilters"))
      }
      title={copy.filters.label}
      preload={prepared}
      actions={
        <Button type="button" color="text" disabled={!modified} onClick={onReset}>
          {copy.filters.reset}
        </Button>
      }
    >
      {timeline && (
        <section {...bem({ element: "section" })}>
          <h2>{copy.timelines.categories.label}</h2>
          <ButtonGroup variant="connected" aria-label={copy.timelines.categories.label}>
            {timelineCategories.map((option) => (
              <Button
                key={option}
                type="button"
                color="outlined"
                selected={option === timeline}
                onClick={() => {
                  if (option !== timeline) onTimelineChange(option);
                }}
                icon={
                  <MdSymbol registered>{copy.timelines.categories.options[option].icon}</MdSymbol>
                }
              >
                {copy.timelines.categories.options[option].label}
              </Button>
            ))}
          </ButtonGroup>
        </section>
      )}
      <section {...bem({ element: "section" })}>
        <h2>{copy.filters.years.heading}</h2>
        <YearsField years={years} onYearsChange={onYearsChange} />
      </section>
      {groupBy && (
        <section {...bem({ element: "section" })}>
          <h2>{copy.filters.groupBy.heading}</h2>
          <AutocompleteField
            variant="outlined"
            label={copy.filters.groupBy.heading}
            value={groupBy}
            options={groupByOptions}
            leadingIcon={<MdSymbol>group_work</MdSymbol>}
            onValueChange={(value) => {
              if (value && value !== groupBy) onGroupByChange(value);
            }}
          />
        </section>
      )}
      <section {...bem({ element: "section" })}>
        <h2>{copy.filters.filter.heading}</h2>
        <CatalogueFilterList>
          <CatalogueFilter
            kind="profiles"
            value={filters.profiles}
            onChange={(profiles) =>
              onFiltersChange({ profiles: profiles && [...profiles], cherry: undefined })
            }
            cherry={filters.cherry}
            onCherryChange={(cherry) =>
              onFiltersChange({ cherry: cherry || undefined, profiles: undefined })
            }
            icon={<MdSymbol>keyboard_keys</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="materials"
            value={filters.materials}
            onChange={(materials) => onFiltersChange({ materials: materials && [...materials] })}
            icon={<MdSymbol>texture</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="manufacturers"
            value={filters.manufacturers}
            onChange={(manufacturers) =>
              onFiltersChange({ manufacturers: manufacturers && [...manufacturers] })
            }
            icon={<MdSymbol>factory</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <ShippingFilter
            shipped={filters.shipped}
            onShippedChange={(shipped) => onFiltersChange({ shipped })}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="designers"
            value={filters.designers}
            onChange={(designers) => onFiltersChange({ designers: designers && [...designers] })}
            exclude={filters.excludeDesigners}
            onExcludeChange={(exclude) =>
              onFiltersChange({ excludeDesigners: exclude || undefined })
            }
            icon={<MdSymbol>person</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="regions"
            value={filters.regions}
            onChange={(regions) => onFiltersChange({ regions: regions && [...regions] })}
            exclude={filters.excludeRegions}
            onExcludeChange={(exclude) => onFiltersChange({ excludeRegions: exclude || undefined })}
            icon={<MdSymbol>public</MdSymbol>}
          />
          <hr aria-hidden="true" />
          <CatalogueFilter
            kind="vendors"
            value={filters.vendors}
            onChange={(vendors) => onFiltersChange({ vendors: vendors && [...vendors] })}
            exclude={filters.excludeVendors}
            onExcludeChange={(exclude) => onFiltersChange({ excludeVendors: exclude || undefined })}
            icon={<MdSymbol>store</MdSymbol>}
          />
        </CatalogueFilterList>
      </section>
    </SideSheet>
  );
}
