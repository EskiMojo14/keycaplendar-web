import { materialShape } from "@kyralabs/m3e-shapes";
import BEMHelper from "react-bem-helper";

import {
  ExploreFilterDrawer,
  type ExploreFilterDrawerProps,
} from "#/routes/(keysets)/(explore)/-components/explore-filter-drawer";
import { panelId } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import { EmptyState } from "#/shared/components/empty-state";
import { MdSymbol } from "#/shared/components/symbol";
import { TabPanels } from "#/shared/components/tabs";

const bem = BEMHelper("explore-page");
const backdrop = materialShape("Cookie4Sided");

export function ExploreContent({ tab, ...filters }: ExploreFilterDrawerProps) {
  return (
    <div {...bem()}>
      <div {...bem({ element: "content" })}>
        <TabPanels id={panelId}>
          <EmptyState
            backdrop={backdrop}
            icon={
              <MdSymbol canFill={copy.tabs.tab[tab].canFill}>{copy.tabs.tab[tab].icon}</MdSymbol>
            }
            title={copy.panel[tab]}
          />
        </TabPanels>
      </div>
      <ExploreFilterDrawer tab={tab} {...filters} />
    </div>
  );
}
