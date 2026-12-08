import { useEffect } from "react";
import BEMHelper from "react-bem-helper";

import { exploreSortDefaults, type Tab } from "#/routes/(keysets)/(explore)/-constants";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import {
  keysetGroupingOptions,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortOptions, type KeysetSortBy } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { Button } from "#/shared/components/buttons/button";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { SideSheet } from "#/shared/components/side-sheet";
import { SortControls, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import {
  exploreFiltersOpenChanged,
  exploreFiltersToggled,
  selectExploreFiltersOpen,
} from "#/shared/store/ui";

const bem = BEMHelper("explore-filter-drawer");

export interface ExploreFilterDrawerProps extends SortSelection<KeysetSortBy> {
  tab: Tab;
  groupBy: KeysetGrouping;
  modified: boolean;
  onSortChange: (selection: SortSelection<KeysetSortBy>) => void;
  onGroupByChange: (groupBy: KeysetGrouping) => void;
  onResetSort: () => void;
}

interface ExploreFiltersActionProps {
  modified?: boolean;
}

export function ExploreFiltersAction({ modified = false }: ExploreFiltersActionProps) {
  const filtersOpen = useAppSelector(selectExploreFiltersOpen);
  const dispatch = useAppDispatch();

  return (
    <IconButton
      type="button"
      color="standard"
      aria-label={copy.filters.label}
      aria-description={modified ? copy.filters.sort.modified : undefined}
      aria-haspopup="dialog"
      aria-expanded={filtersOpen}
      tooltip={copy.filters.label}
      tooltipOpts={{ placement: "bottom" }}
      icon={
        <BadgedBox badge={modified && <Badge />}>
          <MdSymbol>filter_list</MdSymbol>
        </BadgedBox>
      }
      onClick={() => dispatch(exploreFiltersToggled())}
    />
  );
}

export function ExploreFilterDrawer({
  tab,
  sortBy,
  sortDir,
  groupBy,
  modified,
  onSortChange,
  onGroupByChange,
  onResetSort,
}: ExploreFilterDrawerProps) {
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
    <SideSheet
      open={filtersOpen}
      onOpenChange={(open) => dispatch(exploreFiltersOpenChanged(open))}
      title={copy.filters.label}
    >
      <section {...bem({ element: "section" })}>
        <div {...bem({ element: "heading" })}>
          <h2>{copy.filters.sort.heading}</h2>
          <Button
            type="button"
            color="text"
            size="small"
            disabled={!modified}
            onClick={onResetSort}
          >
            {copy.filters.sort.reset}
          </Button>
        </div>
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
      <section {...bem({ element: "section" })}>
        <h2>{copy.filters.filter.heading}</h2>
        <p>{copy.filters.filter.placeholder}</p>
      </section>
    </SideSheet>
  );
}
