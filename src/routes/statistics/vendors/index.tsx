import { createFileRoute } from "@tanstack/react-router";

import { ComingSoon } from "#/routes/statistics/-components/coming-soon";
import * as copy from "#/routes/statistics/-copy";
import { pageMetadata } from "#/shared/lib/metadata";

export const Route = createFileRoute("/statistics/vendors/")({
  head: () => pageMetadata({ ...copy.metadata.vendors, canonicalPath: "/statistics/vendors" }),
  component: () => <ComingSoon tab="vendors" />,
});
