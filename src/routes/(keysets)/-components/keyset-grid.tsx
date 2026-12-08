import type { ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { Keyset } from "#/shared/lib/keysets";

import { KeysetCard } from "./keyset-card";
import { keysetGroup } from "./keyset-group";
import type { KeysetSortBy } from "./keyset-sort";
import { useKeysetGridTransition } from "./use-keyset-grid-transition";

const bem = BEMHelper("search-results");

interface KeysetGridProps {
  keysets: Array<Keyset>;
  groupBy?: KeysetSortBy;
  suspendPalette?: boolean;
  renderActions?: (keyset: Keyset) => ReactNode;
  renderSummary?: (displayedCount: number) => ReactNode;
}

export function KeysetGrid({
  keysets,
  groupBy,
  suspendPalette,
  renderActions,
  renderSummary,
}: KeysetGridProps) {
  const { displayedKeysets, displayedGroupBy, gridRef } = useKeysetGridTransition(keysets, groupBy);

  return (
    <>
      {renderSummary?.(displayedKeysets.length)}
      <ol {...bem("grid")} ref={gridRef}>
        {displayedKeysets.flatMap((keyset, index) => {
          const group = displayedGroupBy ? keysetGroup(keyset, displayedGroupBy) : undefined;
          const previous = displayedKeysets[index - 1];
          const previousGroup =
            displayedGroupBy && previous ? keysetGroup(previous, displayedGroupBy) : undefined;
          const heading = group !== undefined && group !== previousGroup;
          return [
            ...(heading
              ? [
                  <li key={`heading-${keyset.id}`} {...bem("group-heading")} role="presentation">
                    <h2>{group}</h2>
                  </li>,
                ]
              : []),
            <li
              key={keyset.id}
              data-keyset=""
              style={{ "--keyset-transition-name": keysetTransitionName(keyset.id) }}
            >
              <KeysetCard
                keyset={keyset}
                headingLevel={displayedGroupBy ? 3 : 2}
                suspendPalette={suspendPalette}
                actions={renderActions?.(keyset)}
              />
            </li>,
          ];
        })}
      </ol>
    </>
  );
}
