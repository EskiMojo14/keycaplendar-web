import { useMemo } from "react";

import { naturalCollator } from "#/shared/lib/intl/collators";
import type { Keyset } from "#/shared/lib/keysets";

import { keysetGroups, type KeysetGridEntry, type KeysetGroupBy } from "./keyset-group";

export function useKeysetResultEntries(
  keysets: Array<Keyset>,
  groupBy?: KeysetGroupBy,
  designerOrder?: "asc" | "desc",
  orderedEntries?: Array<KeysetGridEntry>,
) {
  return useMemo(() => {
    if (orderedEntries) return orderedEntries;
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
      const direction = designerOrder === "asc" ? 1 : -1;
      grouped.sort(([a], [b]) => direction * naturalCollator.compare(a ?? "", b ?? ""));
      for (const [, members] of grouped) {
        members.sort(
          (a, b) =>
            naturalCollator.compare(a.profile, b.profile) ||
            naturalCollator.compare(a.colorway, b.colorway) ||
            naturalCollator.compare(a.id, b.id),
        );
      }
    }
    return grouped.flatMap(([group, members]): Array<KeysetGridEntry> =>
      members.map((keyset) => ({ keyset, group, groupCount: members.length })),
    );
  }, [keysets, groupBy, designerOrder, orderedEntries]);
}
