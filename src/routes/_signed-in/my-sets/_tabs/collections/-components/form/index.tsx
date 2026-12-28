import {
  CreateCollectionDialog,
  RenameCollectionDialog,
} from "#/routes/(keysets)/-components/collection-form";
import type { PublicProfile } from "#/shared/lib/auth/account";
import { useAppDispatch, useAppSelector } from "#/shared/store/hooks";
import { modalClosed, selectModalProps } from "#/shared/store/ui";
import type { AppSupabaseClient } from "#types/supabase";

interface CollectionDialogProps {
  supabase: AppSupabaseClient;
  accountId: string;
  creator: PublicProfile;
}

/** Creates or renames a collection, whichever the open `collection` modal asks for. */
export function CollectionDialog({ creator, ...props }: CollectionDialogProps) {
  const dispatch = useAppDispatch();
  const selected = useAppSelector((state) => selectModalProps(state, "collection"));
  if (!selected) return null;
  const onClose = () => dispatch(modalClosed("collection"));
  if ("id" in selected) {
    return (
      <RenameCollectionDialog
        key={selected.id}
        {...props}
        collection={selected}
        onClose={onClose}
      />
    );
  }
  return <CreateCollectionDialog {...props} creator={creator} onClose={onClose} />;
}
