import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/(explore)/$tab")({
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  return <div>Hello "/(explore)/$tab"!</div>;
}
