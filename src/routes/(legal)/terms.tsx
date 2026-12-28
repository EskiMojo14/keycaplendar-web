import { createFileRoute } from "@tanstack/react-router";

import { MarkdownBody } from "#/shared/components/markdown/body";
import { ReadingPane } from "#/shared/components/pane/reading";
import { pageMetadata } from "#/shared/lib/metadata";

import Content from "./-content/terms.mdx";
import * as copy from "./-copy";

import paneStyles from "#/shared/components/pane/reading/index.css?url";

export const Route = createFileRoute("/(legal)/terms")({
  staticData: { pane: true, appBar: { title: copy.terms.title } },
  head: () => {
    const metadata = pageMetadata({
      ...copy.terms,
      canonicalPath: "/terms",
      // Remove once the placeholder is replaced.
      noIndex: true,
    });
    return {
      ...metadata,
      links: [...metadata.links, { rel: "stylesheet", href: paneStyles }],
    };
  },
  component: TermsPage,
});

// oxlint-disable-next-line react/only-export-components
function TermsPage() {
  return (
    <ReadingPane>
      <MarkdownBody>
        <Content />
      </MarkdownBody>
    </ReadingPane>
  );
}
