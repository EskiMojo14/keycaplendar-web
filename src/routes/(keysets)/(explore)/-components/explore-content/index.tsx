import { useDeferredValue, useMemo } from "react";
import BEMHelper from "react-bem-helper";

import {
  ExploreFilterDrawer,
  type ExploreFilterDrawerProps,
} from "#/routes/(keysets)/(explore)/-components/explore-filter-drawer";
import { ExploreResults } from "#/routes/(keysets)/(explore)/-components/explore-results";
import { panelId } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import { paneScrollId } from "#/shared/components/pane";
import { PaneFooter } from "#/shared/components/pane/footer";
import { TabPanels } from "#/shared/components/tabs";

const bem = BEMHelper("explore-page");

export function ExploreContent({ tab, ...filters }: ExploreFilterDrawerProps) {
  const sort = useMemo(
    () => ({ tab, sortBy: filters.sortBy, sortDir: filters.sortDir, groupBy: filters.groupBy }),
    [tab, filters.sortBy, filters.sortDir, filters.groupBy],
  );
  const deferredSort = useDeferredValue(sort);
  const pendingSort = sort.tab === deferredSort.tab && sort !== deferredSort;
  const displayedSort = pendingSort ? deferredSort : sort;

  return (
    <div {...bem()}>
      <div
        {...bem({ element: "content", extra: "pane" })}
        data-scroll-restoration-id={paneScrollId}
      >
        <TabPanels id={panelId}>
          <div {...bem({ element: "results-boundary" })}>
            <output className="search-results__announcement">
              {pendingSort ? copy.results.updatingSort : ""}
            </output>
            <div
              aria-busy={pendingSort}
              inert={pendingSort}
              data-pending={pendingSort || undefined}
            >
              {/* Tab-specific identity prevents shared cards from moving between panels. */}
              <ExploreResults
                key={tab}
                tab={tab}
                sort={{ sortBy: displayedSort.sortBy, sortDir: displayedSort.sortDir }}
                groupBy={displayedSort.groupBy}
                profiles={filters.profiles}
                excludeProfiles={filters.excludeProfiles}
                cherry={filters.cherry}
                materials={filters.materials}
                excludeMaterials={filters.excludeMaterials}
                regions={filters.regions}
                excludeRegions={filters.excludeRegions}
                vendors={filters.vendors}
                excludeVendors={filters.excludeVendors}
                designers={filters.designers}
                excludeDesigners={filters.excludeDesigners}
                shipped={filters.shipped}
                savedCategories={filters.savedCategories}
                colours={filters.colours}
                everyColour={filters.everyColour}
              />
            </div>
          </div>
        </TabPanels>
        <PaneFooter />
      </div>
      <ExploreFilterDrawer tab={tab} {...filters} />
    </div>
  );
}
