import { SortModal, type SortOption, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./-copy";
import type { SearchSortBy } from "./-sort-constants";

const dateOrder = {
  asc: { label: copy.sort.oldest, icon: <MdSymbol canFill={false}>history</MdSymbol> },
  desc: { label: copy.sort.newest, icon: <MdSymbol canFill={false}>update</MdSymbol> },
};

const options: ReadonlyArray<SortOption<SearchSortBy>> = [
  {
    value: "relevance",
    label: copy.sort.bestMatch,
    defaultOrder: "asc",
    icon: <MdSymbol>search</MdSymbol>,
  },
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
    value: "gb_launch",
    label: copy.sort.groupBuy,
    defaultOrder: "desc",
    icon: <MdSymbol>event</MdSymbol>,
    order: dateOrder,
  },
  {
    value: "ic_date",
    label: copy.sort.interestCheck,
    defaultOrder: "desc",
    icon: <MdSymbol>campaign</MdSymbol>,
    order: dateOrder,
  },
];

interface SearchSortProps extends SortSelection<SearchSortBy> {
  onChange: (selection: SortSelection<SearchSortBy>) => void;
}

export function SearchSort({ onChange, ...selection }: SearchSortProps) {
  return (
    <SortModal
      {...selection}
      label={copy.sortLabel}
      sortByLabel={copy.sort.sortBy}
      orderLabel={copy.sort.order}
      options={options}
      onChange={onChange}
    />
  );
}
