import { createFileRoute } from "@tanstack/react-router";
import { notFound } from "@tanstack/react-router";
import { use } from "react";

export const Route = createFileRoute("/(explore)/$tab")({
  beforeLoad: ({ params }) => {
    if (params.tab !== "calendar") {
      throw notFound();
    }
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
