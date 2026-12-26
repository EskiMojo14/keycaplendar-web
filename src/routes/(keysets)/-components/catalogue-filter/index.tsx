import {
  useQueryErrorResetBoundary,
  QueryErrorResetBoundary,
  useSuspenseQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import {
  createContext,
  Suspense,
  useContext,
  useEffect,
  useRef,
  type ReactNode,
  type RefObject,
} from "react";
import BEMHelper from "react-bem-helper";

import { catalogueFilterOptions, type FilterKind } from "#/routes/(keysets)/(explore)/-queries";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import { Button } from "#/shared/components/buttons/button";
import { ButtonGroup } from "#/shared/components/buttons/button-group";
import { FilterChip } from "#/shared/components/chip";
import { FilterControls } from "#/shared/components/filter-controls";
import { MdSymbol } from "#/shared/components/symbol";
import { CherriesSymbol } from "#/shared/components/symbol/cherries";
import { ShippingOffSymbol } from "#/shared/components/symbol/shipping-off";

import * as copy from "./copy";

const bem = BEMHelper("catalogue-filter");
const rootRouteApi = getRouteApi("__root__");

/** A vertical list of filters, separated by dividers placed as `<hr>` children. */
export function CatalogueFilterList({ children }: { children: ReactNode }) {
  return <div {...bem({ element: "list" })}>{children}</div>;
}

export interface ShippingFilterProps {
  shipped?: boolean;
  onShippedChange: (shipped: boolean | undefined) => void;
}

export function ShippingFilter({ shipped, onShippedChange }: ShippingFilterProps) {
  return (
    <fieldset {...bem({ element: "group" })}>
      <legend {...bem({ element: "label" })}>{copy.shipping}</legend>
      <div {...bem({ element: "chips" })}>
        <FilterChip
          type="button"
          selected={shipped === true}
          icon={<MdSymbol>local_shipping</MdSymbol>}
          onClick={() => onShippedChange(shipped === true ? undefined : true)}
        >
          {copy.shipped}
        </FilterChip>
        <FilterChip
          type="button"
          selected={shipped === false}
          icon={<ShippingOffSymbol />}
          onClick={() => onShippedChange(shipped === false ? undefined : false)}
        >
          {copy.unshipped}
        </FilterChip>
      </div>
    </fieldset>
  );
}

interface FilterBoundaryContextValue {
  label: string;
  revealed: RefObject<boolean>;
}

const FilterBoundaryContext = createContext<FilterBoundaryContextValue | null>(null);

export interface FilterBoundaryProps {
  label: string;
  children: ReactNode;
}

/**
 * Shows a filter's loading and error states. A sheet can load its filters while hidden, so a
 * failure from then is retried once when the sheet opens, rather than greeting the user with it.
 */
export function FilterBoundary({ label, children }: FilterBoundaryProps) {
  // A hidden sheet disconnects effects, so this is only true while the filter can be seen.
  const revealed = useRef(false);
  useEffect(() => {
    revealed.current = true;
    return () => {
      revealed.current = false;
    };
  }, []);

  return (
    <FilterBoundaryContext value={{ label, revealed }}>
      <QueryErrorResetBoundary>
        {() => (
          <CatchBoundary
            getResetKey={() => label}
            errorComponent={FilterError}
            onCatch={(error) => console.error(copy.error(label), error)}
          >
            <Suspense fallback={<p>{copy.loading(label)}</p>}>{children}</Suspense>
          </CatchBoundary>
        )}
      </QueryErrorResetBoundary>
    </FilterBoundaryContext>
  );
}

function FilterError({ reset }: ErrorComponentProps) {
  const boundary = useContext(FilterBoundaryContext);
  if (!boundary) throw new Error("FilterError must be rendered by FilterBoundary.");
  const { label, revealed } = boundary;
  const queryReset = useQueryErrorResetBoundary();
  const retry = () => {
    queryReset.reset();
    reset();
  };

  useEffect(() => {
    // Runs before the boundary's own effect when both are revealed together, so an error that
    // appears while the filter is already visible is left for the user to retry.
    if (revealed.current) return;
    queryReset.reset();
    reset();
  }, [queryReset, reset, revealed]);

  return (
    <div>
      <p>{copy.error(label)}</p>
      <Button color="text" onClick={retry}>
        {copy.retry}
      </Button>
    </div>
  );
}

export interface CatalogueFilterProps {
  kind: FilterKind;
  value?: ReadonlyArray<string>;
  onChange: (value: ReadonlyArray<string> | undefined) => void;
  /** Whether every Cherry profile is selected, rather than `value`. */
  cherry?: boolean;
  onCherryChange?: (cherry: boolean) => void;
  exclude?: boolean;
  onExcludeChange?: (exclude: boolean) => void;
  icon?: ReactNode;
}

/**
 * Selects catalogue values of one kind, loading its options on first render.
 * Pass `onExcludeChange` to offer excluding the selection instead.
 */
export function CatalogueFilter(props: CatalogueFilterProps) {
  return (
    <FilterBoundary label={copy.kind[props.kind]}>
      <CatalogueFilterData {...props} />
    </FilterBoundary>
  );
}

/**
 * A choice of profiles. `cherry` follows the Cherry tag instead of naming profiles: `true` keeps
 * only Cherry profiles, and `false` leaves them out.
 */
export interface ProfileSelection {
  profiles?: Array<string>;
  excludeProfiles?: true;
  cherry?: boolean;
}

export interface ProfileFilterProps extends ProfileSelection {
  onChange: (selection: ProfileSelection) => void;
}

/** Includes or excludes profiles, by name or as every Cherry profile. */
export function ProfileFilter({ profiles, excludeProfiles, cherry, onChange }: ProfileFilterProps) {
  // A shared link can set only `cherry`, so it decides the mode unless profiles are named.
  const exclude =
    cherry !== undefined && profiles === undefined ? !cherry : Boolean(excludeProfiles);
  return (
    <CatalogueFilter
      kind="profiles"
      value={profiles}
      onChange={(next) =>
        onChange({
          profiles: next && [...next],
          excludeProfiles: exclude || undefined,
          cherry: undefined,
        })
      }
      cherry={cherry !== undefined}
      onCherryChange={(next) =>
        onChange({
          profiles: undefined,
          excludeProfiles: exclude || undefined,
          cherry: next ? !exclude : undefined,
        })
      }
      exclude={exclude}
      onExcludeChange={(next) =>
        onChange({
          profiles,
          excludeProfiles: next || undefined,
          cherry: cherry === undefined ? undefined : !next,
        })
      }
      icon={<MdSymbol>keyboard_keys</MdSymbol>}
    />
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
  const label = copy.kind[kind];
  const result = useSuspenseQuery(catalogueFilterOptions(supabase, kind));
  useFetchErrorSnackbar({
    failed: result.isRefetchError,
    errorUpdatedAt: result.errorUpdatedAt,
    message: copy.refreshError(label),
    retryLabel: copy.retry,
    retry: result.refetch,
  });
  const cherryProfiles =
    cherry && value === undefined
      ? result.data
          .filter((option) => "cherry" in option && option.cherry)
          .map((option) => option.value)
      : undefined;
  const selected = cherryProfiles ?? value;
  // Cherry profiles are already the literal selection, so none of them means none selected.
  const controlSelection = cherryProfiles ?? mapFilterSelection(value, exclude);
  const knownValues = new Set(result.data.map((option) => option.value));
  const unavailable = selected?.filter((item) => !knownValues.has(item)) ?? [];
  const options = [...result.data, ...unavailable.map((item) => ({ value: item, label: item }))];
  return (
    <>
      {onExcludeChange && (
        <div {...bem({ element: "mode-group" })}>
          <h3 {...bem({ element: "label" })}>{label}</h3>
          <ButtonGroup variant="connected" size="small" aria-label={copy.selectionMode(label)}>
            <Button
              type="button"
              color="tonal"
              aria-label={copy.includeMode(label)}
              icon={<MdSymbol>check_circle</MdSymbol>}
              selected={!exclude}
              onClick={() => onExcludeChange(false)}
            >
              {copy.include}
            </Button>
            <Button
              type="button"
              color="tonal"
              aria-label={copy.excludeMode(label)}
              icon={<MdSymbol>block</MdSymbol>}
              selected={exclude}
              onClick={() => onExcludeChange(true)}
            >
              {copy.exclude}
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
          {copy.anyCherry}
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
