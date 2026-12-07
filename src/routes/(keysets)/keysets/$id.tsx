import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/(keysets)/keysets/$id")({
  component: RouteComponent,
});

// oxlint-disable-next-line react/only-export-components
function RouteComponent() {
  return null;
}
