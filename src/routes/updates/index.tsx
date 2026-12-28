import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ReadingPane } from "#/shared/components/pane/reading";
import { pageMetadata } from "#/shared/lib/metadata";

import { UpdateList } from "./-components/update-list";
import * as copy from "./-copy";
import { getUpdates } from "./-query";
import { useMarkUpdatesSeen } from "./-seen";

import paneStyles from "#/shared/components/pane/reading/index.css?url";
import listStyles from "./-components/update-list/index.css?url";

export const Route = createFileRoute("/updates/")({
  staticData: { pane: true, appBar: { title: copy.title } },
  loader: async ({ context: { queryClient } }) => {
    await queryClient.query(getUpdates());
  },
  head: () => {
    const metadata = pageMetadata({
      title: copy.title,
      description: copy.description,
      canonicalPath: "/updates",
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: listStyles },
        { rel: "stylesheet", href: paneStyles },
      ],
    };
  },
  component: UpdatesPage,
});

// oxlint-disable-next-line react/only-export-components
function UpdatesPage() {
  const { data: updates } = useSuspenseQuery(getUpdates());
  useMarkUpdatesSeen(updates[0]?.date);
  return (
    <ReadingPane>
      <UpdateList updates={updates} />
    </ReadingPane>
  );
}
