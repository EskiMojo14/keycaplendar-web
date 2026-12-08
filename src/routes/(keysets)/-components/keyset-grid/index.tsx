import { useMemo, type ReactNode } from "react";
import BEMHelper from "react-bem-helper";

import { KeysetCard } from "#/routes/(keysets)/-components/keyset-card";
import {
  keysetGroups,
  type KeysetGridEntry,
  type KeysetGroupBy,
} from "#/routes/(keysets)/-components/keyset-group";
import { useKeysetGridTransition } from "#/routes/(keysets)/-components/use-keyset-grid-transition";
import { keysetTransitionName } from "#/routes/(keysets)/-keyset-transition-name";
import type { Keyset } from "#/shared/lib/keysets";
import { useAppSelector } from "#/shared/store/hooks";
import { selectKeysetDetailTransitionSource } from "#/shared/store/ui";

const bem = BEMHelper("search-results");

interface KeysetGridProps {
  keysets: Array<Keyset>;
  groupBy?: KeysetGroupBy;
  designerOrder?: "asc" | "desc";
  suspendPalette?: boolean;
  renderActions?: (keyset: Keyset) => ReactNode;
  renderSummary?: (displayedCount: number) => ReactNode;
}

export function KeysetGrid({
  keysets,
  groupBy,
  designerOrder,
  suspendPalette,
  renderActions,
  renderSummary,
}: KeysetGridProps) {
  const detailSource = useAppSelector(selectKeysetDetailTransitionSource);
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
    const grouped = [...groups];
    if (groupBy === "designer" && designerOrder) {
      const collator = new Intl.Collator("en-GB", { sensitivity: "base" });
      const direction = designerOrder === "asc" ? 1 : -1;
      grouped.sort(([a], [b]) => direction * collator.compare(a ?? "", b ?? ""));
      for (const [, members] of grouped) {
        members.sort(
          (a, b) =>
            collator.compare(a.profile, b.profile) ||
            collator.compare(a.colorway, b.colorway) ||
            collator.compare(a.id, b.id),
        );
      }
    }
    return grouped.flatMap(([group, members]): Array<KeysetGridEntry> =>
      members.map((keyset) => ({ keyset, group })),
    );
  }, [keysets, groupBy, designerOrder]);
  const { displayedEntries, displayedGroupBy, gridRef } = useKeysetGridTransition(entries, groupBy);
  const selectedEntry = displayedEntries.find(
    ({ group, keyset }) => JSON.stringify([group, keyset.id]) === detailSource?.occurrence,
  );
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
          const occurrence = JSON.stringify([group, keyset.id]);
          const detailTransitionEnabled =
            selectedEntry?.keyset.id === keyset.id
              ? occurrence === detailSource?.occurrence
              : firstInstance;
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
                headingLevel={displayedGroupBy ? 3 : 2}
                suspendPalette={suspendPalette}
                transitionEnabled={detailTransitionEnabled}
                transitionOccurrence={occurrence}
                actions={renderActions?.(keyset)}
              />
            </li>,
          ];
        })}
      </ol>
    </>
  );
}
