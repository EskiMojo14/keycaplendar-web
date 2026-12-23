import { createFileRoute } from "@tanstack/react-router";

import { ComingSoon } from "#/routes/statistics/-components/coming-soon";
import * as copy from "#/routes/statistics/-copy";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/statistics/timelines/")({
  head: () => pageMetadata({ ...copy.metadata.timelines, canonicalPath: "/statistics/timelines" }),
  component: () => <ComingSoon tab="timelines" />,
});
