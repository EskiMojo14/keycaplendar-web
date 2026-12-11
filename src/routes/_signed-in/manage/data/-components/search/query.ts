import { getRouteApi } from "@tanstack/react-router";

import { normalizeSearchText } from "#/shared/lib/search-text";

export const dataRouteApi = getRouteApi("/_signed-in/manage/data");

type DataName<T> = (item: T) => string;

export function filterData<T>(items: ReadonlyArray<T>, query: string, name: DataName<T>) {
  const normalizedQuery = normalizeSearchText(query.trim());
  return items.filter((item) => normalizeSearchText(name(item)).includes(normalizedQuery));
}

export function useDataSearch() {
  return dataRouteApi.useSearch({ select: (search) => search.query ?? "" });
}
