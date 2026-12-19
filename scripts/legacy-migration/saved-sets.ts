import type { Enums } from "#types/supabase";

import type { LegacySavedSet } from "./legacy-source";

export interface HeldSavedSet {
  email: string;
  keysetId: string;
  category: Enums<"user_keyset_category">;
}

export interface SavedSetPlan {
  rows: Array<HeldSavedSet>;
  /** Saved sets whose keyset was deleted from, or rejected by, the import. */
  dropped: number;
  forAccounts: number;
  held: number;
}

/** Maps legacy saved sets to imported keysets, dropping those without one. */
export function planSavedSets({
  savedSets,
  importedIds,
  accountEmails,
}: {
  savedSets: ReadonlyArray<LegacySavedSet>;
  importedIds: ReadonlySet<string>;
  accountEmails: ReadonlySet<string>;
}): SavedSetPlan {
  const rows = new Map<string, HeldSavedSet>();
  let dropped = 0;
  for (const savedSet of savedSets) {
    if (!importedIds.has(savedSet.legacyKeysetId)) {
      dropped++;
      continue;
    }
    const row = {
      email: savedSet.email,
      keysetId: savedSet.legacyKeysetId,
      category: savedSet.category,
    };
    rows.set(JSON.stringify(row), row);
  }

  const forAccounts = [...rows.values()].filter((row) => accountEmails.has(row.email)).length;
  return { rows: [...rows.values()], dropped, forAccounts, held: rows.size - forAccounts };
}
