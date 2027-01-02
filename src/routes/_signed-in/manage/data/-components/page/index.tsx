import { PostgrestError } from "@supabase/supabase-js";
import {
  useMutation,
  type UseMutationOptions,
  type UseSuspenseQueryResult,
} from "@tanstack/react-query";
import type { ReactNode } from "react";

import { useRefetchErrorSnackbar } from "#/routes/(keysets)/-components/use-fetch-error-snackbar";
import type { DataListActions } from "#/routes/_signed-in/manage/data/-components/list";
import { DataNoResults } from "#/routes/_signed-in/manage/data/-components/no-results";
import { DataPagination } from "#/routes/_signed-in/manage/data/-components/pagination";
import {
  filterData,
  useDataSearch,
} from "#/routes/_signed-in/manage/data/-components/search/query";
import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import type { DataModal } from "#/routes/_signed-in/manage/data/-modal";
import { useConfirm } from "#/shared/components/confirm/context";
import { MdSymbol } from "#/shared/components/symbol";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";
import { modalOpened } from "#/shared/store/ui";

interface DataPageProps<TItem, TResult> {
  modal: DataModal;
  query: UseSuspenseQueryResult<ReadonlyArray<TItem>>;
  getName: (item: TItem) => string;
  /** Deletes the item with the given name. */
  deletion: UseMutationOptions<TResult, Error, string>;
  copy: {
    title: string;
    refreshError: string;
    deleteConfirmation: (name: string) => string;
    deleteError: (name: string) => string;
  };
  /** Renders the list for the items that match the search and have been paged in. */
  children: (items: ReadonlyArray<TItem>, actions: DataListActions) => ReactNode;
}

/** A page of named items that can be searched, paged, created, edited and deleted. */
export function DataPage<TItem, TResult>({
  modal,
  query,
  getName,
  deletion,
  copy,
  children,
}: DataPageProps<TItem, TResult>) {
  const dispatch = useAppDispatch();
  const confirm = useConfirm();
  const search = useDataSearch();
  const matching = filterData(query.data, search, getName);
  useRefetchErrorSnackbar({ query, message: copy.refreshError, retryLabel: dataCopy.retry });
  const { mutate: deleteItem } = useMutation({
    ...deletion,
    onError: (error, name) => {
      console.error(`Could not delete ${modal}`, error);
      dispatch(
        showSnackbar({
          message:
            error instanceof PostgrestError && error.code === "23503"
              ? `${copy.deleteError(name)} ${dataCopy.stillInUse}`
              : copy.deleteError(name),
          showCloseButton: true,
          sound: "error",
        }),
      );
    },
  });
  const actions: DataListActions = {
    onCreate: () => dispatch(modalOpened(modal)),
    onEdit: (name) => dispatch(modalOpened(modal, { name })),
    onDelete: (name) =>
      void confirm({
        heroIcon: <MdSymbol>delete</MdSymbol>,
        title: dataCopy.deleteLabel(name),
        description: copy.deleteConfirmation(name),
        confirmLabel: dataCopy.deleteAction,
        destructive: true,
      }).then((confirmed) => confirmed && deleteItem(name)),
  };
  return (
    <>
      <h1 className="data-management-title">{copy.title}</h1>
      {query.data.length > 0 && matching.length === 0 ? (
        <DataNoResults />
      ) : (
        <DataPagination key={search} items={matching}>
          {(visible) => children(visible, actions)}
        </DataPagination>
      )}
    </>
  );
}
