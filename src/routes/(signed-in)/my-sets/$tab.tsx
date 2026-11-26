import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/(signed-in)/my-sets/$tab")({
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  return <div>Hello "/(signed-in)/my-sets/$tab"!</div>;
}
