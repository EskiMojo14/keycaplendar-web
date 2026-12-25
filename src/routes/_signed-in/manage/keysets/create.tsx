import { createFileRoute } from "@tanstack/react-router";

import { pageMetadata } from "#/shared/lib/metadata";

import { KeysetForm } from "./-components/form";
import { preloadKeysetForm } from "./-components/form/queries";
import * as copy from "./-copy";
import { useSaveKeyset } from "./-use-save-keyset";

export const Route = createFileRoute("/_signed-in/manage/keysets/create")({
  loader: ({ context: { queryClient, supabase } }) => {
    preloadKeysetForm({ queryClient, supabase });
  },
  staticData: { appBar: { title: copy.create.title } },
  head: () =>
    pageMetadata({ ...copy.create, canonicalPath: "/manage/keysets/create", noIndex: true }),
  component: CreateKeyset,
});

// oxlint-disable-next-line react/only-export-components
function CreateKeyset() {
  const { submit, thumbnailError, clearThumbnailError, createConflict } = useSaveKeyset();
  return (
    <KeysetForm
      onSubmit={submit}
      createConflict={createConflict}
      thumbnailError={thumbnailError}
      onThumbnailChange={clearThumbnailError}
    />
  );
}
