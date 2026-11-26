import { createFileRoute } from "@tanstack/react-router";
import { use } from "react";
import * as v from "valibot";

import { parseParams } from "#/utils/route";

import { tabsSchema } from "./-constants";

const paramsSchema = v.object({
  tab: v.optional(tabsSchema),
});

export const Route = createFileRoute("/(explore)/{-$tab}")({
  params: {
    parse: parseParams(paramsSchema),
  },
  loader: () => ({
    slowPromise: new Promise((resolve) => setTimeout(resolve, 5000)),
  }),
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  const { slowPromise } = Route.useLoaderData();
  use(slowPromise);
  return <div>Hello "/(explore)/$tab"!</div>;
}
