import { materialShape } from "@kyralabs/m3e-shapes";

import type { KeysetGrouping } from "#/routes/(keysets)/-components/keyset-group";
import { KeysetResults } from "#/routes/(keysets)/-components/keyset-results";
import type { KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import type { Tab } from "#/routes/_signed-in/my-sets/-constants";
import * as copy from "#/routes/_signed-in/my-sets/-copy";
import { savedSetsOptions } from "#/routes/_signed-in/my-sets/-queries";
import { EmptyState } from "#/shared/components/empty-state";
import type { SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import type { AppSupabaseClient } from "#types/supabase";

const backdrop = materialShape("Puffy");

interface MySetsResultsProps {
  tab: Tab;
  accountId: string;
  supabase: AppSupabaseClient;
  sort: SortSelection<KeysetSortBy>;
  groupBy: KeysetGrouping;
}

export function MySetsResults({ tab, accountId, supabase, sort, groupBy }: MySetsResultsProps) {
  return (
    <KeysetResults
      options={savedSetsOptions({ supabase, accountId, category: tab, sort, groupBy })}
      label={copy.panel[tab].title}
      empty={
        <EmptyState
          backdrop={backdrop}
          icon={<MdSymbol registered>{copy.tabs.tab[tab].icon}</MdSymbol>}
          title={copy.panel[tab].empty}
          headingLevel={1}
        />
      }
    />
  );
}
