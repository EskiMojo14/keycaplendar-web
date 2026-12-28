import { materialShape } from "@kyralabs/m3e-shapes";
import {
  QueryErrorResetBoundary,
  useQueryErrorResetBoundary,
  useSuspenseInfiniteQuery,
} from "@tanstack/react-query";
import { CatchBoundary, getRouteApi, type ErrorComponentProps } from "@tanstack/react-router";
import { Suspense, useMemo } from "react";

import type { ColourMatch } from "#/routes/(keysets)/(explore)/-colour-filter";
import type { Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import { exploreKeysetsOptions } from "#/routes/(keysets)/(explore)/-queries";
import type { ExploreSavedCategory } from "#/routes/(keysets)/(explore)/-queries";
import { KeysetGrid } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGridEntry, KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetList } from "#/routes/(keysets)/-components/keyset-list";
import { KeysetPagination } from "#/routes/(keysets)/-components/keyset-pagination";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import { useFetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { KeysetResultsKey } from "#/routes/(keysets)/-result-queries";
import emptyUrl from "#/shared/assets/empty.webp";
import { Button } from "#/shared/components/buttons/button";
import { EmptyState } from "#/shared/components/empty-state";
import { LoadingIndicator } from "#/shared/components/loading-indicator";
import { useView } from "#/shared/components/prefs/context";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { Keyset } from "#/shared/lib/keysets";

const backdrop = materialShape("Cookie4Sided");
const rootRouteApi = getRouteApi("__root__");

export interface ExploreResultsProps {
  tab: Tab;
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
  profiles?: ReadonlyArray<string>;
  excludeProfiles?: boolean;
  cherry?: boolean;
  materials?: ReadonlyArray<string>;
  excludeMaterials?: boolean;
  regions?: ReadonlyArray<string>;
  excludeRegions?: boolean;
  vendors?: ReadonlyArray<string>;
  excludeVendors?: boolean;
  designers?: ReadonlyArray<string>;
  excludeDesigners?: boolean;
  shipped?: boolean;
  savedCategories?: ReadonlyArray<ExploreSavedCategory>;
  colours?: ReadonlyArray<string>;
  colourMatch?: ColourMatch;
}

export function ExploreResults(props: ExploreResultsProps) {
  const { account } = rootRouteApi.useRouteContext();
  return (
    <QueryErrorResetBoundary>
      {() => (
        <CatchBoundary
          getResetKey={() =>
            JSON.stringify([
              account?.id,
              props.tab,
              props.sort,
              props.groupBy,
              props.profiles,
              props.excludeProfiles,
              props.cherry,
              props.materials,
              props.excludeMaterials,
              props.regions,
              props.excludeRegions,
              props.vendors,
              props.excludeVendors,
              props.designers,
              props.excludeDesigners,
              props.shipped,
              props.savedCategories,
              props.colours,
              props.colourMatch,
            ])
          }
          errorComponent={ResultsError}
          onCatch={(error) => console.error("Could not load Explore sets.", error)}
        >
          <Suspense
            fallback={
              <div className="search-results__loading">
                <LoadingIndicator label={copy.results.loading} />
              </div>
            }
          >
            <ResultsData {...props} />
          </Suspense>
        </CatchBoundary>
      )}
    </QueryErrorResetBoundary>
  );
}

function ResultsError({ reset }: ErrorComponentProps) {
  const queryReset = useQueryErrorResetBoundary();
  return (
    <EmptyState
      backdrop={backdrop}
      icon={<MdSymbol>error</MdSymbol>}
      title={copy.results.error}
      headingLevel={1}
      action={
        <Button
          color="outlined"
          onClick={() => {
            queryReset.reset();
            reset();
          }}
        >
          {copy.results.retry}
        </Button>
      }
    />
  );
}

function ResultsData({
  tab,
  sort,
  groupBy,
  profiles,
  excludeProfiles,
  cherry,
  materials,
  excludeMaterials,
  regions,
  excludeRegions,
  vendors,
  excludeVendors,
  designers,
  excludeDesigners,
  shipped,
  savedCategories,
  colours,
  colourMatch,
}: ExploreResultsProps) {
  const { supabase, account } = rootRouteApi.useRouteContext();
  const accountId = account?.id ?? null;
  const options = exploreKeysetsOptions({
    supabase,
    accountId,
    tab,
    sort,
    groupBy,
    profiles,
    materials,
    regions,
    vendors,
    designers,
    shipped,
    cherry,
    savedCategories,
    excludeProfiles,
    excludeMaterials,
    excludeDesigners,
    excludeRegions,
    excludeVendors,
    colours,
    colourMatch,
  });
  const results = useSuspenseInfiniteQuery(options);
  const entries = useMemo(
    () => results.data.pages.flatMap((page) => page.entries),
    [results.data.pages],
  );
  const keysets = useMemo(
    () => [...new Map(entries.map(({ keyset }) => [keyset.id, keyset])).values()],
    [entries],
  );
  useFetchErrorSnackbar({
    failed: results.isRefetchError,
    errorUpdatedAt: results.errorUpdatedAt,
    message: copy.results.refreshError,
    retryLabel: copy.results.retry,
    retry: results.refetch,
  });

  if (!keysets.length) {
    const filtered =
      profiles !== undefined ||
      cherry !== undefined ||
      materials !== undefined ||
      regions !== undefined ||
      vendors !== undefined ||
      designers !== undefined ||
      shipped !== undefined ||
      savedCategories !== undefined ||
      Boolean(colours?.length);
    if (filtered) {
      return (
        <EmptyState
          icon={<img src={emptyUrl} alt="" width={176} height={176} />}
          title={copy.filters.filter.noMatches}
          headingLevel={1}
          style={{ "--empty-state-icon-size": 176 }}
        />
      );
    }
    return (
      <EmptyState
        backdrop={backdrop}
        icon={<MdSymbol registered>{copy.tabs.tab[tab].icon}</MdSymbol>}
        title={copy.panel[tab]}
        headingLevel={1}
      />
    );
  }
  const listProps = { keysets, entries, groupBy, resultsKey: options.queryKey };
  return (
    <div className="explore-page__results">
      <ResultItems {...listProps} />
      <KeysetPagination {...results} />
    </div>
  );
}

interface ResultItemsProps {
  keysets: Array<Keyset>;
  entries: Array<KeysetGridEntry>;
  groupBy: KeysetGrouping;
  resultsKey: KeysetResultsKey;
}

function ResultItems({ keysets, entries, groupBy, resultsKey }: ResultItemsProps) {
  const { view } = useView();
  const Results = view === "list" ? KeysetList : KeysetGrid;
  return (
    <Results
      keysets={keysets}
      orderedEntries={entries}
      resultsKey={resultsKey}
      groupBy={groupBy === "none" ? undefined : groupBy}
      suspendPalette={false}
    />
  );
}
