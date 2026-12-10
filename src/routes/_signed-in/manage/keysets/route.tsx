import { createFileRoute } from "@tanstack/react-router";

export const Route = createFileRoute("/_signed-in/manage/keysets")({
  staticData: {
    fab: null,
  },
});
