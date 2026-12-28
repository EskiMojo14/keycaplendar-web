import { useNavigate } from "@tanstack/react-router";

import { SearchBar } from "#/shared/components/search/search-bar";

import { useDataSearch } from "./query";

interface DataSearchProps {
  label: string;
  value: string;
  onChange: (value: string) => void;
}

export function DataSearch({ label, value, onChange }: DataSearchProps) {
  return (
    <search className="data-management-search">
      <SearchBar
        label={label}
        name="query"
        value={value}
        onChange={(event) => onChange(event.currentTarget.value)}
      />
    </search>
  );
}

interface DataSearchAppBarProps {
  label: string;
  from:
    | "/manage/data/profiles/"
    | "/manage/data/designers/"
    | "/manage/data/vendors/"
    | "/manage/data/regions/"
    | "/manage/data/materials/"
    | "/manage/data/manufacturers/"
    | "/manage/data/colours/";
}

export function DataSearchAppBar({ label, from }: DataSearchAppBarProps) {
  const query = useDataSearch();
  const navigate = useNavigate({ from });

  return (
    <DataSearch
      label={label}
      value={query}
      onChange={(value) => {
        void navigate({
          search: (previous) => ({ ...previous, query: value || undefined }),
          replace: true,
          resetScroll: false,
          viewTransition: false,
        }).catch((error: unknown) => console.error("Could not update the data search.", error));
      }}
    />
  );
}
