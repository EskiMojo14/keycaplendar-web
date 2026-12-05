import { materialShape } from "@kyralabs/m3e-shapes";
import { useState, type Dispatch, type ReactNode, type SetStateAction } from "react";
import BEMHelper from "react-bem-helper";
import { createRequiredContext } from "required-react-context";

import { IconButton } from "#/shared/components/buttons/icon-button";
import { EmptyState } from "#/shared/components/empty-state";
import { SideSheet } from "#/shared/components/side-sheet";
import { MdSymbol } from "#/shared/components/symbol";
import { TabPanels } from "#/shared/components/tabs";

import { panelId, type Tab } from "./-constants";
import * as copy from "./-copy";

const bem = BEMHelper("explore-page");
const backdrop = materialShape("Cookie4Sided");

interface ExploreContentProps {
  tab: Tab;
}

interface ExploreFiltersContextValue {
  filtersOpen: boolean;
  setFiltersOpen: Dispatch<SetStateAction<boolean>>;
}

const { ExploreFiltersContext, useExploreFilters } =
  createRequiredContext<ExploreFiltersContextValue>().with({ name: "exploreFilters" });

interface ExploreFiltersProviderProps {
  children: ReactNode;
}

export function ExploreFiltersProvider({ children }: ExploreFiltersProviderProps) {
  const [filtersOpen, setFiltersOpen] = useState(false);

  return (
    <ExploreFiltersContext value={{ filtersOpen, setFiltersOpen }}>
      {children}
    </ExploreFiltersContext>
  );
}

export function ExploreFiltersAction() {
  const { filtersOpen, setFiltersOpen } = useExploreFilters();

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
      onClick={() => setFiltersOpen((open) => !open)}
    />
  );
}

export function ExploreContent({ tab }: ExploreContentProps) {
  const { filtersOpen, setFiltersOpen } = useExploreFilters();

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
      <SideSheet open={filtersOpen} onOpenChange={setFiltersOpen} title={copy.filters.label}>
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
