import { createFileRoute } from "@tanstack/react-router";

import { MarkdownBody } from "#/shared/components/markdown/body";
import { ReadingPane } from "#/shared/components/pane/reading";
import { pageMetadata } from "#/shared/lib/metadata";

import Content from "./-content/privacy.mdx";
import * as copy from "./-copy";

import paneStyles from "#/shared/components/pane/reading/index.css?url";

export const Route = createFileRoute("/(legal)/privacy")({
  staticData: { pane: true, appBar: { title: copy.privacy.title } },
  head: () => {
    const metadata = pageMetadata({
      ...copy.privacy,
      canonicalPath: "/privacy",
      // Remove once the placeholder is replaced.
      noIndex: true,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: paneStyles }],
    };
  },
  component: PrivacyPage,
});

// oxlint-disable-next-line react/only-export-components
function PrivacyPage() {
  return (
    <ReadingPane>
      <MarkdownBody>
        <Content />
      </MarkdownBody>
    </ReadingPane>
  );
}
