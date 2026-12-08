import { useMemo, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { Keyset } from "#/shared/lib/keysets";

import { KeysetCard } from "./keyset-card";
import { keysetGroup, type KeysetGroupBy } from "./keyset-group";
import { useKeysetGridTransition } from "./use-keyset-grid-transition";

const bem = BEMHelper("search-results");

interface KeysetGridProps {
  keysets: Array<Keyset>;
  groupBy?: KeysetGroupBy;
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
  const groupedKeysets = useMemo(() => {
    if (!groupBy) return keysets;
    const groups = new Map<string, Array<Keyset>>();
    for (const keyset of keysets) {
      const group = keysetGroup(keyset, groupBy);
      const members = groups.get(group);
      if (members) members.push(keyset);
      else groups.set(group, [keyset]);
    }
    return [...groups.values()].flat();
  }, [keysets, groupBy]);
  const { displayedKeysets, displayedGroupBy, gridRef } = useKeysetGridTransition(
    groupedKeysets,
    groupBy,
  );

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
