import { createFileRoute } from "@tanstack/react-router";

import { EditorPlaceholder } from "#/routes/(keysets)/_signed-in/_editor/-components/editor-placeholder";
import * as copy from "#/routes/(keysets)/_signed-in/_editor/-copy";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/(keysets)/_signed-in/_editor/edit/$id")({
  head: ({ params: { id } }) =>
    pageMetadata({ ...copy.edit, canonicalPath: `/edit/${encodeURIComponent(id)}`, noIndex: true }),
  staticData: { appBar: { title: copy.edit.title } },
  component: EditorPlaceholder,
});
