import { createFileRoute } from "@tanstack/react-router";

import { pageMetadata } from "#/shared/lib/metadata";

import { EditorPlaceholder } from "./-components/editor-placeholder";
import * as copy from "./-copy";

export const Route = createFileRoute("/(keysets)/_signed-in/_editor/create")({
  head: () => pageMetadata({ ...copy.create, canonicalPath: "/create", noIndex: true }),
  staticData: { appBar: { title: copy.create.title } },
  component: EditorPlaceholder,
});
