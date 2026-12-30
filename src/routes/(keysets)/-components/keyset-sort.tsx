import * as v from "valibot";

import type { SortOption } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./keyset-sort-copy";

export const keysetSortBySchema = v.picklist([
  "name",
  "designer",
  "vendor",
  "gb_launch",
  "gb_end",
  "ic_date",
  "created_at",
  "updated_at",
]);
export type KeysetSortBy = v.InferOutput<typeof keysetSortBySchema>;

const dateOrder = {
  asc: { label: copy.sort.oldest, icon: <MdSymbol canFill={false}>history</MdSymbol> },
  desc: { label: copy.sort.newest, icon: <MdSymbol canFill={false}>update</MdSymbol> },
};

export const keysetSortOptions: ReadonlyArray<SortOption<KeysetSortBy>> = [
  {
    value: "name",
    label: copy.sort.name,
    defaultOrder: "asc",
    icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol>,
    order: {
      asc: { label: copy.sort.ascending, icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol> },
      desc: {
        label: copy.sort.descending,
        icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol>,
      },
    },
  },
  {
    value: "designer",
    label: copy.sort.designer,
    defaultOrder: "asc",
    icon: <MdSymbol>person</MdSymbol>,
    order: {
      asc: { label: copy.sort.ascending, icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol> },
      desc: {
        label: copy.sort.descending,
        icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol>,
      },
    },
  },
  {
    value: "vendor",
    label: copy.sort.vendor,
    defaultOrder: "asc",
    icon: <MdSymbol>storefront</MdSymbol>,
    order: {
      asc: { label: copy.sort.ascending, icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol> },
      desc: {
        label: copy.sort.descending,
        icon: <MdSymbol canFill={false}>sort_by_alpha</MdSymbol>,
      },
    },
  },
  {
    value: "gb_launch",
    label: copy.sort.groupBuy,
    defaultOrder: "desc",
    icon: <MdSymbol>event_available</MdSymbol>,
    order: dateOrder,
  },
  {
    value: "gb_end",
    label: copy.sort.groupBuyEnd,
    defaultOrder: "asc",
    icon: <MdSymbol>event_busy</MdSymbol>,
    order: dateOrder,
  },
  {
    value: "ic_date",
    label: copy.sort.interestCheck,
    defaultOrder: "desc",
    icon: <MdSymbol>campaign</MdSymbol>,
    order: dateOrder,
  },
  {
    value: "created_at",
    label: copy.sort.added,
    defaultOrder: "desc",
    icon: <MdSymbol>calendar_add_on</MdSymbol>,
    order: dateOrder,
  },
  {
    value: "updated_at",
    label: copy.sort.updated,
    defaultOrder: "desc",
    icon: <MdSymbol>edit_calendar</MdSymbol>,
    order: dateOrder,
  },
];
