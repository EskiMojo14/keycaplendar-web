import { useSuspenseQuery } from "@tanstack/react-query";
import { createFileRoute } from "@tanstack/react-router";

import { ReadingPane } from "#/shared/components/pane/reading";
import { pageMetadata } from "#/shared/lib/metadata";

import { UpdatePost } from "./-components/update-post";
import { UpdatesBack } from "./-components/updates-back";
import { getUpdateContent } from "./-content";
import * as copy from "./-copy";
import { clearPostReload, reloadOutdatedPost } from "./-outdated";
import { getUpdate } from "./-query";
import { useMarkUpdatesSeen } from "./-seen";

import paneStyles from "#/shared/components/pane/reading/index.css?url";
import postStyles from "./-components/update-post/index.css?url";

export const Route = createFileRoute("/updates/$slug")({
  staticData: { pane: true, appBar: { title: copy.title, navigation: <UpdatesBack /> } },
  loader: async ({ context: { queryClient }, params: { slug }, preload }) => {
    const update = await queryClient.query(getUpdate(slug));
    // Loaders are part of every page's initial load, and the list of posts grows over time.
    try {
      const content = await import("./-content");
      await content.getUpdateContent(slug).preload?.();
    } catch (error) {
      reloadOutdatedPost({ slug, preload, error });
    }
    clearPostReload(slug);
    return update;
  },
  head: ({ loaderData, params: { slug } }) => {
    const metadata = pageMetadata({
      title: loaderData?.title ?? copy.title,
      description: loaderData?.summary ?? copy.description,
      canonicalPath: loaderData ? `/updates/${slug}` : undefined,
    });
    return {
      ...metadata,
      links: [
        ...metadata.links,
        { rel: "stylesheet", href: postStyles },
        { rel: "stylesheet", href: paneStyles },
      ],
    };
  },
  component: UpdatePage,
});

// oxlint-disable-next-line react/only-export-components
function UpdatePage() {
  const { slug } = Route.useParams();
  const { data: update } = useSuspenseQuery(getUpdate(slug));
  useMarkUpdatesSeen(update.date);
  const Content = getUpdateContent(slug);
  return (
    <ReadingPane>
      <UpdatePost update={update}>
        {/* oxlint-disable-next-line react/static-components -- Looks up a component created with its module. */}
        <Content />
      </UpdatePost>
    </ReadingPane>
  );
}
