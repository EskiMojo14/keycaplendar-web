import { materialShape } from "@kyralabs/m3e-shapes";

import type { Tab } from "#/routes/statistics/-constants";
import * as copy from "#/routes/statistics/-copy";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";

const backdrop = materialShape("Clover4Leaf");

interface ComingSoonProps {
  tab: Tab;
}

/** Placeholder content for a statistics view that hasn't been built yet. */
export function ComingSoon({ tab }: ComingSoonProps) {
  return (
    <EmptyState
      backdrop={backdrop}
      icon={
        <MdSymbol registered canFill={copy.tabs.tab[tab].canFill}>
          {copy.tabs.tab[tab].icon}
        </MdSymbol>
      }
      title={copy.panel[tab]}
    />
  );
}
