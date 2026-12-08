import {
  defaultKeysetGrouping,
  keysetGroupingOptions,
  type KeysetGrouping,
} from "#/routes/(keysets)/-components/keyset-group";
import { keysetSortOptions } from "#/routes/(keysets)/-components/keyset-sort";
import * as sortCopy from "#/routes/(keysets)/-components/keyset-sort-copy";
import * as copy from "#/routes/(keysets)/search/-copy";
import type { SearchSortBy } from "#/routes/(keysets)/search/-sort-constants";
import { SortModal, type SortOption, type SortSelection } from "#/shared/components/sort-modal";
import { MdSymbol } from "#/shared/components/symbol";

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
  groupBy: KeysetGrouping;
  onGroupByChange: (groupBy: KeysetGrouping) => void;
}

export function SearchSort({ onChange, groupBy, onGroupByChange, ...selection }: SearchSortProps) {
  return (
    <SortModal
      {...selection}
      label={copy.sortLabel}
      sortByLabel={copy.sort.sortBy}
      orderLabel={copy.sort.order}
      options={options}
      modified={
        selection.sortBy !== "relevance" ||
        selection.sortDir !== "asc" ||
        groupBy !== defaultKeysetGrouping(selection.sortBy)
      }
      onChange={onChange}
      grouping={{
        label: sortCopy.grouping.label,
        value: groupBy,
        options: keysetGroupingOptions,
        onChange: onGroupByChange,
      }}
    />
  );
}
