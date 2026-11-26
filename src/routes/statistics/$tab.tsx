import { createFileRoute } from "@tanstack/react-router";
import * as v from "valibot";

import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";

const paramsSchema = v.object({
  tab: tabsSchema,
});

export const Route = createFileRoute("/statistics/$tab")({
  params: {
    parse: parseParams(paramsSchema),
  },
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  return <div>Hello "/statistics/$tab"!</div>;
}
