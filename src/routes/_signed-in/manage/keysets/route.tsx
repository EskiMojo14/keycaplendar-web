import { createFileRoute } from "@tanstack/react-router";

import { modalClosed } from "#/shared/store/ui";

import dataStyles from "#/routes/_signed-in/manage/data/-styles.css?url";
import formStyles from "./-components/form/index.css?url";

export const Route = createFileRoute("/_signed-in/manage/keysets")({
  head: () => ({
    links: [
      { rel: "stylesheet", href: dataStyles },
      { rel: "stylesheet", href: formStyles },
    ],
  }),
  onLeave: ({ context }) => {
    context.store.dispatch(modalClosed("profile"));
    context.store.dispatch(modalClosed("designer"));
    context.store.dispatch(modalClosed("vendor"));
  },
  staticData: { fab: null, hideMobileNavigation: true },
});
