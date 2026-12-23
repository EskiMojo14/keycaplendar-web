import { createFileRoute } from "@tanstack/react-router";

import { ComingSoon } from "#/routes/statistics/-components/coming-soon";
import * as copy from "#/routes/statistics/-copy";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/statistics/shipped/")({
  head: () => pageMetadata({ ...copy.metadata.shipped, canonicalPath: "/statistics/shipped" }),
  component: () => <ComingSoon tab="shipped" />,
});
