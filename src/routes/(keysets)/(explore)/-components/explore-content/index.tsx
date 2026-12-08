import { materialShape } from "@kyralabs/m3e-shapes";
import { useEffect } from "react";
import BEMHelper from "react-bem-helper";

import { exploreSortDefaults, panelId, type Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import {
  keysetGroupingOptions,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortOptions, type KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { SideSheet } from "#/shared/components/side-sheet";
import { SortControls, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { TabPanels } from "#/shared/components/tabs";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import {
  exploreFiltersOpenChanged,
  exploreFiltersToggled,
  selectExploreFiltersOpen,
} from "#/shared/store/ui";

const bem = BEMHelper("explore-page");
const backdrop = materialShape("Cookie4Sided");

interface ExploreContentProps extends SortSelection<KeysetSortBy> {
  tab: Tab;
  groupBy: KeysetGrouping;
  onSortChange: (selection: SortSelection<KeysetSortBy>) => void;
  onGroupByChange: (groupBy: KeysetGrouping) => void;
}

export function ExploreFiltersAction() {
  const filtersOpen = useAppSelector(selectExploreFiltersOpen);
  const dispatch = useAppDispatch();

  return (
    <IconButton
      type="button"
      color="standard"
      aria-label={copy.filters.label}
      aria-haspopup="dialog"
      aria-expanded={filtersOpen}
      tooltip={copy.filters.label}
      tooltipOpts={{ placement: "bottom" }}
      icon={<MdSymbol>filter_list</MdSymbol>}
      onClick={() => dispatch(exploreFiltersToggled())}
    />
  );
}

export function ExploreContent({
  tab,
  sortBy,
  sortDir,
  groupBy,
  onSortChange,
  onGroupByChange,
}: ExploreContentProps) {
  const filtersOpen = useAppSelector(selectExploreFiltersOpen);
  const dispatch = useAppDispatch();

  useEffect(
    () => () => {
      dispatch(exploreFiltersOpenChanged(false));
    },
    [dispatch],
  );
  const defaults = exploreSortDefaults[tab];
  const sortOptions = keysetSortOptions.map((option) =>
    option.value === defaults.sortBy ? { ...option, defaultOrder: defaults.sortDir } : option,
  );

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
      <SideSheet
        open={filtersOpen}
        onOpenChange={(open) => dispatch(exploreFiltersOpenChanged(open))}
        title={copy.filters.label}
      >
        <section {...bem({ element: "filter-section" })}>
          <h2>{copy.filters.sort.heading}</h2>
          <SortControls
            sortBy={sortBy}
            sortDir={sortDir}
            sortByLabel={sortCopy.sort.sortBy}
            orderLabel={sortCopy.sort.order}
            options={sortOptions}
            onChange={onSortChange}
            grouping={{
              label: sortCopy.grouping.label,
              value: groupBy,
              options: keysetGroupingOptions,
              onChange: onGroupByChange,
            }}
          />
        </section>
        <section {...bem({ element: "filter-section" })}>
          <h2>{copy.filters.filter.heading}</h2>
          <p>{copy.filters.filter.placeholder}</p>
        </section>
      </SideSheet>
    </div>
  );
}
