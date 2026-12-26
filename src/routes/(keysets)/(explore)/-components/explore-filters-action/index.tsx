import { useEffect } from "react";

import * as copy from "#/routes/(keysets)/(explore)/-copy";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { onPageIdle } from "#/shared/lib/loading/on-page-idle";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import {
  modalPrepared,
  modalToggled,
  selectModalOpen,
  selectModalPrepared,
} from "#/shared/store/ui";

interface ExploreFiltersActionProps {
  modified?: boolean;
  filtersModified?: boolean;
}

export function ExploreFiltersAction({
  modified = false,
  filtersModified = false,
}: ExploreFiltersActionProps) {
  const filtersOpen = useAppSelector((state) => selectModalOpen(state, "exploreFilters"));
  const filtersPrepared = useAppSelector((state) => selectModalPrepared(state, "exploreFilters"));
  const dispatch = useAppDispatch();
  const prepare = () => dispatch(modalPrepared("exploreFilters"));

  // A tap gives no warning before opening, so the controls render once the page is idle.
  useEffect(() => {
    if (filtersPrepared) return undefined;
    return onPageIdle(() => dispatch(modalPrepared("exploreFilters")));
  }, [dispatch, filtersPrepared]);

  return (
    <IconButton
      type="button"
      color="standard"
      aria-description={
        modified && filtersModified
          ? copy.filters.filter.sortAndFilterModified
          : modified
            ? copy.filters.sort.modified
            : filtersModified
              ? copy.filters.filter.modified
              : undefined
      }
      aria-haspopup="dialog"
      aria-expanded={filtersOpen}
      tooltip={copy.filters.label}
      tooltipOpts={{ placement: "bottom" }}
      icon={
        <BadgedBox badge={(modified || filtersModified) && <Badge />}>
          <MdSymbol>filter_list</MdSymbol>
        </BadgedBox>
      }
      onPointerEnter={prepare}
      onFocus={prepare}
      onPointerDown={prepare}
      onClick={() => dispatch(modalToggled("exploreFilters"))}
    />
  );
}
