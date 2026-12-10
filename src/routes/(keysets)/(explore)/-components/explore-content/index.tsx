import BEMHelper from "react-bem-helper";

import {
  ExploreFilterDrawer,
  type ExploreFilterDrawerProps,
} from "#/routes/(keysets)/(explore)/-components/explore-filter-drawer";
import { ExploreResults } from "#/routes/(keysets)/(explore)/-components/explore-results";
import { panelId } from "#/routes/(keysets)/(explore)/-constants";
import { TabPanels } from "#/shared/components/tabs";

const bem = BEMHelper("explore-page");

export function ExploreContent({ tab, ...filters }: ExploreFilterDrawerProps) {
  return (
    <div {...bem()}>
      <div {...bem({ element: "content" })}>
        <TabPanels id={panelId}>
          <ExploreResults
            tab={tab}
            sort={{ sortBy: filters.sortBy, sortDir: filters.sortDir }}
            groupBy={filters.groupBy}
            profiles={filters.profiles}
            cherry={filters.cherry}
            regions={filters.regions}
            vendors={filters.vendors}
            shipped={filters.shipped}
            savedCategories={filters.savedCategories}
          />
        </TabPanels>
      </div>
      <ExploreFilterDrawer tab={tab} {...filters} />
    </div>
  );
}
