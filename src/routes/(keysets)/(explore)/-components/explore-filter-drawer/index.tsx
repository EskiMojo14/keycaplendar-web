import type { ExploreFilterControlsProps } from "#/routes/(keysets)/(explore)/-components/explore-filter-controls";
import * as copy from "#/routes/(keysets)/(explore)/-copy";
import { LazyContent } from "#/shared/components/lazy-content";
import { SideSheet } from "#/shared/components/side-sheet";
import { lazyModule } from "#/shared/lib/loading/lazy-module";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, modalOpened, selectModalOpen, selectModalPrepared } from "#/shared/store/ui";

export type ExploreFilterDrawerProps = ExploreFilterControlsProps;

const filterControls = lazyModule(
  () => import("#/routes/(keysets)/(explore)/-components/explore-filter-controls"),
);

export function ExploreFilterDrawer(props: ExploreFilterDrawerProps) {
  const filtersOpen = useAppSelector((state) => selectModalOpen(state, "exploreFilters"));
  // The filters button prepares the controls and their options ahead of opening.
  const filtersPrepared = useAppSelector((state) => selectModalPrepared(state, "exploreFilters"));
  const dispatch = useAppDispatch();

  return (
    <SideSheet
      open={filtersOpen}
      onOpenChange={(open) =>
        dispatch(open ? modalOpened("exploreFilters") : modalClosed("exploreFilters"))
      }
      title={copy.filters.label}
      preload={filtersPrepared}
    >
      <LazyContent module={filterControls}>
        {({ ExploreFilterControls }) => <ExploreFilterControls {...props} />}
      </LazyContent>
    </SideSheet>
  );
}
