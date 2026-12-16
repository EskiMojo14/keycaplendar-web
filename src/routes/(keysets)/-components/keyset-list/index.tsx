import { useId } from "react";

import type { KeysetGridProps } from "#/routes/(keysets)/-components/keyset-grid";
import { KeysetListItem } from "#/routes/(keysets)/-components/keyset-list-item";
import * as copy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useKeysetGridTransition } from "#/routes/(keysets)/-components/use-keyset-grid-transition";
import { useKeysetResultEntries } from "#/routes/(keysets)/-components/use-keyset-result-entries";
import { thumbnailLoadingAt } from "#/routes/(keysets)/-thumbnail-loading";
import { List } from "#/shared/components/list";
import { useAppSelector } from "#/shared/store/hooks";
import { selectKeysetDetailTransitionSource } from "#/shared/store/ui";

export function KeysetList({
  keysets,
  groupBy,
  designerOrder,
  orderedEntries,
  suspendPalette = false,
  favourites,
  renderSummary,
}: KeysetGridProps) {
  const detailSource = useAppSelector(selectKeysetDetailTransitionSource);
  const headingId = useId();
  const entries = useKeysetResultEntries(keysets, groupBy, designerOrder, orderedEntries);
  const { displayedEntries, gridRef } = useKeysetGridTransition<HTMLDivElement>(entries, groupBy);
  const selectedEntry = displayedEntries.find(
    ({ group, keyset }) => JSON.stringify([group, keyset.id]) === detailSource?.occurrence,
  );
  const displayedIds = new Set(displayedEntries.map(({ keyset }) => keyset.id));
  const renderedIds = new Set<string>();
  const groups = Map.groupBy(displayedEntries, (entry) => entry.group);
  const entryIndexes = new Map(displayedEntries.map((entry, index) => [entry, index]));

  return (
    <>
      {renderSummary?.(displayedIds.size)}
      <div
        className="search-results__list"
        ref={gridRef}
        data-keyset-detail-source={detailSource ? "" : undefined}
      >
        {Array.from(groups, ([group, members], index) => {
          const count = members[0]!.groupCount;
          const groupHeadingId = `${headingId}-${index}`;
          return (
            <div key={JSON.stringify([group])}>
              {group !== undefined && (
                <div className="search-results__group-heading">
                  <h2 id={groupHeadingId}>
                    {group} <span className="count">{copy.grouping.count(count)}</span>
                  </h2>
                </div>
              )}
              <List aria-labelledby={group === undefined ? undefined : groupHeadingId}>
                {members.map((entry, memberIndex) => {
                  const { keyset } = entry;
                  const firstInstance = !renderedIds.has(keyset.id);
                  const occurrence = JSON.stringify([group, keyset.id]);
                  const detailTransitionEnabled =
                    selectedEntry?.keyset.id === keyset.id
                      ? occurrence === detailSource?.occurrence
                      : firstInstance;
                  renderedIds.add(keyset.id);
                  return (
                    <KeysetListItem
                      key={occurrence}
                      keyset={keyset}
                      suspendPalette={suspendPalette}
                      transitionEnabled={detailTransitionEnabled}
                      transitionOccurrence={occurrence}
                      resultTransitionEnabled={firstInstance}
                      columnStart={memberIndex < 2}
                      columnEnd={memberIndex >= members.length - 2}
                      thumbnailLoading={thumbnailLoadingAt(entryIndexes.get(entry)!)}
                      favouriteSelected={favourites?.get(keyset.id)}
                    />
                  );
                })}
              </List>
            </div>
          );
        })}
      </div>
    </>
  );
}
