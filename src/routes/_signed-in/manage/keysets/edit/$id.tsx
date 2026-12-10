import { createFileRoute } from "@tanstack/react-router";

import { EditorPlaceholder } from "#/routes/_signed-in/manage/keysets/-components/editor-placeholder";
import * as copy from "#/routes/_signed-in/manage/keysets/-copy";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/_signed-in/manage/keysets/edit/$id")({
  head: ({ params: { id } }) =>
    pageMetadata({
      ...copy.edit,
      canonicalPath: `/manage/keysets/edit/${encodeURIComponent(id)}`,
      noIndex: true,
    }),
  staticData: { appBar: { title: copy.edit.title } },
  component: EditorPlaceholder,
});
