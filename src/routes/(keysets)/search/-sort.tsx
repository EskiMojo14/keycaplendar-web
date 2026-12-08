import { keysetSortOptions } from "#/routes/(keysets)/-components/keyset-sort";
import { SortModal, type SortOption, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";

import * as copy from "./-copy";
import type { SearchSortBy } from "./-sort-constants";

const options: ReadonlyArray<SortOption<SearchSortBy>> = [
  {
    value: "relevance",
    label: copy.sort.bestMatch,
    defaultOrder: "asc",
    icon: <MdSymbol>search</MdSymbol>,
  },
  ...keysetSortOptions,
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
