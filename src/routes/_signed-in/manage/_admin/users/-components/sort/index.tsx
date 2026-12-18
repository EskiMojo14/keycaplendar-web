import { getRouteApi } from "@tanstack/react-router";
import { useOptimistic, useTransition } from "react";

import {
  sortBySchema,
  sortOrderDefaults,
} from "#/routes/_signed-in/manage/_admin/users/-constants";
import * as copy from "#/routes/_signed-in/manage/_admin/users/-copy";
import { SortModal } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";

const routeApi = getRouteApi("/_signed-in/manage/_admin/users/");

const options = sortBySchema.options.map((value) => {
  const option = copy.sortOptions.options[value];
  return {
    value,
    label: option.label,
    icon: (
      <MdSymbol registered canFill={option.canFill}>
        {option.icon}
      </MdSymbol>
    ),
    defaultOrder: sortOrderDefaults[value],
    order: {
      asc: {
        label: option.order.asc.label,
        icon: (
          <MdSymbol registered canFill={option.order.asc.canFill}>
            {option.order.asc.icon}
          </MdSymbol>
        ),
      },
      desc: {
        label: option.order.desc.label,
        icon: (
          <MdSymbol registered canFill={option.order.desc.canFill}>
            {option.order.desc.icon}
          </MdSymbol>
        ),
      },
    },
  };
});

export function UsersSort() {
  const { sortBy, sortDir } = routeApi.useSearch();
  const navigate = routeApi.useNavigate();
  const [, startTransition] = useTransition();
  const [selection, setOptimisticSelection] = useOptimistic({ sortBy, sortDir });

  return (
    <SortModal
      {...selection}
      label={copy.sortLabel}
      sortByLabel={copy.sortOptions.sortBy}
      orderLabel={copy.sortOptions.order}
      options={options}
      modified={selection.sortBy !== "last_sign_in_at" || selection.sortDir !== "desc"}
      onChange={(nextSelection) =>
        startTransition(async () => {
          setOptimisticSelection(nextSelection);
          try {
            await navigate({
              search: (previous) => ({ ...previous, ...nextSelection }),
              replace: true,
              resetScroll: false,
              viewTransition: { types: ["admin-users-list"] },
            });
          } catch (error) {
            console.error("Could not update the sort order.", error);
          }
        })
      }
    />
  );
}
