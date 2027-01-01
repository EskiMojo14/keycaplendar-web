import { useHydrated } from "@tanstack/react-router";
import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";
import {
  keysetOccurrence,
  type KeysetGridEntry,
  type KeysetGroupBy,
} from "#/routes/(keysets)/-components/keyset-group";
import * as copy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { useKeysetGridTransition } from "#/routes/(keysets)/-components/use-keyset-grid-transition";
import { useKeysetResultEntries } from "#/routes/(keysets)/-components/use-keyset-result-entries";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { KeysetResultsKey } from "#/routes/(keysets)/-result-queries";
import { thumbnailLoadingAt } from "#/routes/(keysets)/-thumbnail-loading";
import type { Keyset } from "#/shared/lib/keysets";
import { useAppSelector } from "#/shared/store/hooks";
import { selectKeysetDetailTransitionSource } from "#/shared/store/ui";

const bem = BEMHelper("search-results");

export interface KeysetGridProps {
  keysets: Array<Keyset>;
  groupBy?: KeysetGroupBy;
  designerOrder?: "asc" | "desc";
  orderedEntries?: Array<KeysetGridEntry>;
  /** The query that loaded the results, so details can move to the sets either side. */
  resultsKey?: KeysetResultsKey;
  suspendPalette?: boolean;
  renderSummary?: (displayedCount: number) => ReactNode;
}

export function KeysetGrid({
  keysets,
  groupBy,
  designerOrder,
  orderedEntries,
  resultsKey,
  suspendPalette = false,
  renderSummary,
}: KeysetGridProps) {
  // Server-rendered cards are already visible, so only cards added later animate in.
  const hydrated = useHydrated();
  const detailSource = useAppSelector(selectKeysetDetailTransitionSource);
  const entries = useKeysetResultEntries(keysets, groupBy, designerOrder, orderedEntries);
  const { displayedEntries, displayedGroupBy, gridRef } = useKeysetGridTransition(entries, groupBy);
  const selectedEntry = displayedEntries.find(
    (entry) => keysetOccurrence(entry) === detailSource?.occurrence,
  );
  const displayedIds = new Set(displayedEntries.map(({ keyset }) => keyset.id));
  const renderedIds = new Set<string>();

  return (
    <>
      {renderSummary?.(displayedIds.size)}
      <div {...bem("grid-container")}>
        <ol
          {...bem("grid")}
          ref={gridRef}
          data-animate-entry={hydrated ? "" : undefined}
          data-keyset-detail-source={detailSource ? "" : undefined}
        >
          {displayedEntries.flatMap(({ keyset, recordDate, group, groupCount }, index) => {
            const previousGroup = displayedEntries[index - 1]?.group;
            const heading = group !== undefined && group !== previousGroup;
            const firstInstance = !renderedIds.has(keyset.id);
            const occurrence = keysetOccurrence({ group, keyset });
            const detailTransitionEnabled =
              selectedEntry?.keyset.id === keyset.id
                ? occurrence === detailSource?.occurrence
                : firstInstance;
            renderedIds.add(keyset.id);
            return [
              ...(heading
                ? [
                    <li key={`heading-${group}`} {...bem("group-heading")} role="presentation">
                      <h2>
                        {group} <span className="count">{copy.grouping.count(groupCount)}</span>
                      </h2>
                    </li>,
                  ]
                : []),
              <li
                key={occurrence}
                data-keyset=""
                style={{
                  "--keyset-transition-name": firstInstance
                    ? keysetTransitionName(keyset.id)
                    : "none",
                }}
              >
                <KeysetCard
                  keyset={keyset}
                  recordDate={recordDate}
                  headingLevel={displayedGroupBy ? 3 : 2}
                  suspendPalette={suspendPalette}
                  transitionEnabled={detailTransitionEnabled}
                  transitionOccurrence={occurrence}
                  resultsKey={resultsKey}
                  thumbnailLoading={thumbnailLoadingAt(index)}
                />
              </li>,
            ];
          })}
        </ol>
      </div>
    </>
  );
}
