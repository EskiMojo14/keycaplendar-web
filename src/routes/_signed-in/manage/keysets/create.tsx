import { createFileRoute } from "@tanstack/react-router";

import { pageMetadata } from "#/shared/lib/metadata";

import { KeysetForm } from "./-components/form";
import * as copy from "./-copy";
import { useSaveKeyset } from "./-use-save-keyset";

export const Route = createFileRoute("/_signed-in/manage/keysets/create")({
  head: () =>
    pageMetadata({ ...copy.create, canonicalPath: "/manage/keysets/create", noIndex: true }),
  staticData: { appBar: { title: copy.create.title } },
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
