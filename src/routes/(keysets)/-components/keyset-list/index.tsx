import { useId } from "react";

import type { KeysetGridProps } from "#/routes/(keysets)/-components/keyset-grid";
import type { KeysetGridEntry } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetListItem } from "#/routes/(keysets)/-components/keyset-list-item";
import { useKeysetGridTransition } from "#/routes/(keysets)/-components/use-keyset-grid-transition";
import { useKeysetResultEntries } from "#/routes/(keysets)/-components/use-keyset-result-entries";
import { List } from "#/shared/components/list";
import { useAppSelector } from "#/shared/store/hooks";
import { selectKeysetDetailTransitionSource } from "#/shared/store/ui";

export function KeysetList({
  keysets,
  groupBy,
  designerOrder,
  suspendPalette,
  renderActions,
  renderSummary,
}: KeysetGridProps) {
  const detailSource = useAppSelector(selectKeysetDetailTransitionSource);
  const headingId = useId();
  const entries = useKeysetResultEntries(keysets, groupBy, designerOrder);
  const { displayedEntries, gridRef } = useKeysetGridTransition<HTMLDivElement>(entries, groupBy);
  const selectedEntry = displayedEntries.find(
    ({ group, keyset }) => JSON.stringify([group, keyset.id]) === detailSource?.occurrence,
  );
  const displayedIds = new Set(displayedEntries.map(({ keyset }) => keyset.id));
  const renderedIds = new Set<string>();
  const groups = new Map<string | undefined, Array<KeysetGridEntry>>();
  for (const entry of displayedEntries) {
    const members = groups.get(entry.group);
    if (members) members.push(entry);
    else groups.set(entry.group, [entry]);
  }

  return (
    <>
      {renderSummary?.(displayedIds.size)}
      <div className="search-results__list" ref={gridRef}>
        {Array.from(groups, ([group, members], index) => {
          const groupHeadingId = `${headingId}-${index}`;
          const columnLength = Math.ceil(members.length / 2);
          return (
            <div key={JSON.stringify([group])}>
              {group !== undefined && (
                <div className="search-results__group-heading">
                  <h2 id={groupHeadingId}>{group}</h2>
                </div>
              )}
              <List
                aria-labelledby={group === undefined ? undefined : groupHeadingId}
                style={{ "--keyset-list-rows": columnLength }}
              >
                {members.map(({ keyset }, memberIndex) => {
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
                      columnStart={memberIndex === 0 || memberIndex === columnLength}
                      columnEnd={
                        memberIndex === columnLength - 1 || memberIndex === members.length - 1
                      }
                      actions={renderActions?.(keyset)}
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
