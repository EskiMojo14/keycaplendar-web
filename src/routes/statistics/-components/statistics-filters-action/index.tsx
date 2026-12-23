import * as copy from "#/routes/statistics/-copy";
import { Badge, BadgedBox } from "#/shared/components/badge";
import { IconButton } from "#/shared/components/buttons/icon-button";
import { MdSymbol } from "#/shared/components/symbol";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalPrepared, modalToggled, selectModalOpen } from "#/shared/store/ui";

// The app bar renders this from route static data, so it stays apart from the sheet's heavier
// fields: the route tree, and so every page, loads it.
export interface StatisticsFiltersActionProps {
  modified: boolean;
}

/** Opens the statistics filter sheet, with a badge while anything differs from the defaults. */
export function StatisticsFiltersAction({ modified }: StatisticsFiltersActionProps) {
  const open = useAppSelector((state) => selectModalOpen(state, "statisticsFilters"));
  const dispatch = useAppDispatch();
  const prepare = () => dispatch(modalPrepared("statisticsFilters"));
  return (
    <IconButton
      type="button"
      color="standard"
      aria-description={modified ? copy.filters.modified : undefined}
      aria-haspopup="dialog"
      aria-expanded={open}
      tooltip={copy.filters.action}
      tooltipOpts={{ placement: "bottom" }}
      icon={
        <BadgedBox badge={modified && <Badge />}>
          <MdSymbol>filter_list</MdSymbol>
        </BadgedBox>
      }
      onPointerEnter={prepare}
      onFocus={prepare}
      onPointerDown={prepare}
      onClick={() => dispatch(modalToggled("statisticsFilters"))}
    />
  );
}
