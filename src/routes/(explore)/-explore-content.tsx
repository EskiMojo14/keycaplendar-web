import { materialShape } from "@kyralabs/m3e-shapes";
import { useEffect } from "react";
import BEMHelper from "react-bem-helper";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { SideSheet } from "#/shared/components/side-sheet";
import { MdSymbol } from "#/shared/components/symbol";
import { TabPanels } from "#/shared/components/tabs";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import {
  exploreFiltersOpenChanged,
  exploreFiltersToggled,
  selectExploreFiltersOpen,
} from "#/shared/store/ui";

import { panelId, type Tab } from "./-constants";
import * as copy from "./-copy";

const bem = BEMHelper("explore-page");
const backdrop = materialShape("Cookie4Sided");

interface ExploreContentProps {
  tab: Tab;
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

export function ExploreContent({ tab }: ExploreContentProps) {
  const filtersOpen = useAppSelector(selectExploreFiltersOpen);
  const dispatch = useAppDispatch();

  useEffect(
    () => () => {
      dispatch(exploreFiltersOpenChanged(false));
    },
    [dispatch],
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
          <p>{copy.filters.sort.placeholder}</p>
        </section>
        <section {...bem({ element: "filter-section" })}>
          <h2>{copy.filters.filter.heading}</h2>
          <p>{copy.filters.filter.placeholder}</p>
        </section>
      </SideSheet>
    </div>
  );
}
