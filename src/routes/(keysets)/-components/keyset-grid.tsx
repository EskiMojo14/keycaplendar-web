import { useMemo, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { Keyset } from "#/shared/lib/keysets";

import { KeysetCard } from "./keyset-card";
import { keysetGroups, type KeysetGridEntry, type KeysetGroupBy } from "./keyset-group";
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
  const entries = useMemo(() => {
    const groups = new Map<string | undefined, Array<Keyset>>();
    for (const keyset of keysets) {
      const headings = groupBy ? keysetGroups(keyset, groupBy) : [undefined];
      for (const group of headings) {
        const members = groups.get(group);
        if (members) members.push(keyset);
        else groups.set(group, [keyset]);
      }
    }
    return [...groups].flatMap(([group, members]): Array<KeysetGridEntry> =>
      members.map((keyset) => ({ keyset, group })),
    );
  }, [keysets, groupBy]);
  const { displayedEntries, displayedGroupBy, gridRef } = useKeysetGridTransition(entries, groupBy);
  const displayedIds = new Set(displayedEntries.map(({ keyset }) => keyset.id));
  const renderedIds = new Set<string>();

  return (
    <>
      {renderSummary?.(displayedIds.size)}
      <ol {...bem("grid")} ref={gridRef}>
        {displayedEntries.flatMap(({ keyset, group }, index) => {
          const previousGroup = displayedEntries[index - 1]?.group;
          const heading = group !== undefined && group !== previousGroup;
          const firstInstance = !renderedIds.has(keyset.id);
          renderedIds.add(keyset.id);
          return [
            ...(heading
              ? [
                  <li key={`heading-${group}`} {...bem("group-heading")} role="presentation">
                    <h2>{group}</h2>
                  </li>,
                ]
              : []),
            <li
              key={JSON.stringify([group, keyset.id])}
              data-keyset=""
              style={{
                "--keyset-transition-name": firstInstance
                  ? keysetTransitionName(keyset.id)
                  : "none",
              }}
            >
              <KeysetCard
                keyset={keyset}
                headingLevel={displayedGroupBy ? 3 : 2}
                suspendPalette={suspendPalette}
                transitionEnabled={firstInstance}
                actions={renderActions?.(keyset)}
              />
            </li>,
          ];
        })}
      </ol>
    </>
  );
}
