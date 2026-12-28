import { useOptimistic, useTransition } from "react";

import {
  defaultKeysetGrouping,
  keysetGroupingOptions,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortOptions } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { SortModal } from "#/shared/components/sort-modal";

import type { KeysetResultsSearch } from "./search";

interface KeysetResultsSortProps {
  search: KeysetResultsSearch;
  /**
   * Navigates to the changed search params, resolving once the page has caught up. The update
   * receives the latest params, which can be ahead of `search` while a navigation is pending.
   */
  onSearchChange: (
    update: (previous: KeysetResultsSearch) => Partial<KeysetResultsSearch>,
  ) => Promise<void>;
}

export function KeysetResultsSort({ search, onSearchChange }: KeysetResultsSortProps) {
  const { sortBy, sortDir, groupBy = defaultKeysetGrouping(sortBy) } = search;
  const [, startTransition] = useTransition();
  const [selection, setSelection] = useOptimistic({ sortBy, sortDir, groupBy });
  return (
    <SortModal
      {...selection}
      label={sortCopy.sortLabel}
      sortByLabel={sortCopy.sort.sortBy}
      orderLabel={sortCopy.sort.order}
      options={keysetSortOptions}
      modified={
        selection.sortBy !== "name" ||
        selection.sortDir !== "asc" ||
        selection.groupBy !== "profile"
      }
      grouping={{
        label: sortCopy.grouping.label,
        value: selection.groupBy,
        options: keysetGroupingOptions,
        onChange: (next) => {
          void onSearchChange(() => ({ groupBy: next })).catch((error: unknown) =>
            console.error("Could not update grouping.", error),
          );
        },
      }}
      onChange={(next) =>
        startTransition(async () => {
          const sameField = sortBy === next.sortBy;
          setSelection({
            ...next,
            groupBy: sameField ? groupBy : defaultKeysetGrouping(next.sortBy),
          });
          try {
            await onSearchChange((previous) => ({
              ...next,
              groupBy: previous.sortBy === next.sortBy ? previous.groupBy : undefined,
            }));
          } catch (error) {
            console.error("Could not update the sort order.", error);
          }
        })
      }
    />
  );
}
