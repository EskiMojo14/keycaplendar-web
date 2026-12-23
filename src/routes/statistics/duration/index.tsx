import { createFileRoute } from "@tanstack/react-router";

import { ComingSoon } from "#/routes/statistics/-components/coming-soon";
import * as copy from "#/routes/statistics/-copy";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/statistics/duration/")({
  head: () => pageMetadata({ ...copy.metadata.duration, canonicalPath: "/statistics/duration" }),
  component: () => <ComingSoon tab="duration" />,
});
