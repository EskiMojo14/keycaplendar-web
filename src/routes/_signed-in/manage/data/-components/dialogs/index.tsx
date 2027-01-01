import {
  useSuspenseQuery,
  type QueryKey,
  type UseSuspenseQueryOptions,
} from "@tanstack/react-query";
import { useState, type ReactNode } from "react";

import * as dataCopy from "#/routes/_signed-in/manage/data/-copy";
import type { DataModal } from "#/routes/_signed-in/manage/data/-modal";
import { Button } from "#/shared/components/buttons/button";
import { Dialog, DialogContent } from "#/shared/components/dialog";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, selectModalProps } from "#/shared/store/ui";

interface DataDialogsProps<TData, TItem, TKey extends QueryKey> {
  modal: DataModal;
  /** Loads the items. Only editing needs it, so creating doesn't wait for it. */
  query: UseSuspenseQueryOptions<TData, Error, TData, TKey>;
  find: (data: TData, name: string) => TItem | undefined;
  copy: { edit: string; unavailable: string };
  /** Called after either dialog closes, such as to return focus to the control that opened it. */
  onClose?: () => void;
  /** Renders the form, with the item to edit or nothing when creating one. */
  children: (original: TItem | undefined, onClose: () => void) => ReactNode;
}

/** Shows the create or edit form that the store has open for a kind of data item. */
export function DataDialogs<TData, TItem, TKey extends QueryKey>({
  onClose,
  ...props
}: DataDialogsProps<TData, TItem, TKey>) {
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => selectModalProps(state, props.modal));
  if (!selected) return null;
  const close = () => {
    dispatch(modalClosed(props.modal));
    onClose?.();
  };
  return selected.name === undefined ? (
    props.children(undefined, close)
  ) : (
    <EditDialog key={selected.name} {...props} name={selected.name} onClose={close} />
  );
}

interface EditDialogProps<TData, TItem, TKey extends QueryKey> extends Omit<
  DataDialogsProps<TData, TItem, TKey>,
  "modal" | "onClose"
> {
  name: string;
  onClose: () => void;
}

function EditDialog<TData, TItem, TKey extends QueryKey>({
  query,
  find,
  copy,
  name,
  onClose,
  children,
}: EditDialogProps<TData, TItem, TKey>) {
  const { data } = useSuspenseQuery(query);
  // Keeps the item as it was opened, so a background refetch can't swap the form out mid-edit.
  const [original] = useState(() => find(data, name));
  if (original !== undefined) return children(original, onClose);
  return (
    <Dialog open closedby="closerequest" onClose={onClose}>
      {({ requestClose }) => (
        <DialogContent
          title={copy.edit}
          actions={
            <Button color="text" onClick={() => requestClose()}>
              {dataCopy.cancel}
            </Button>
          }
        >
          <p role="alert">{copy.unavailable}</p>
        </DialogContent>
      )}
    </Dialog>
  );
}
