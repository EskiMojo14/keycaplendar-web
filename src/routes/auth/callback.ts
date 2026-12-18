import { createFileRoute, redirect } from "@tanstack/react-router";
import { deleteCookie, getCookie, setResponseHeader } from "@tanstack/react-start/server";

import {
  getReturnDestination,
  returnDestinationCookie,
} from "#/shared/lib/auth/return-destination";
import { createClient } from "#/shared/lib/supabase";

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        setResponseHeader("Cache-Control", "private, no-store");
        const url = new URL(request.url);
        const destination = getCookie(returnDestinationCookie);
        deleteCookie(returnDestinationCookie, { path: "/auth/callback" });
        const target = getReturnDestination(destination, url);

        // A path starting with // would otherwise be parsed as a host on retry.
        const retryPath = target.pathname.startsWith("//")
          ? `/.${target.pathname}`
          : target.pathname;
        const retry = destination ? `${retryPath}${target.search}${target.hash}` : undefined;

        if (url.searchParams.has("error")) {
          return redirect({
            to: "/sign-in",
            search: { error: "callback", redirect: retry },
            statusCode: 302,
          });
        }
        // Mail scanners open links before people do, so an emailed link's single-use token is
        // verified only once the person confirms on the sign-in page.
        const tokenHash = url.searchParams.get("token_hash");
        if (tokenHash && url.searchParams.get("type") === "email") {
          return redirect({
            to: "/sign-in",
            search: { tokenHash, redirect: retry },
            statusCode: 302,
          });
        }
        const code = url.searchParams.get("code");
        if (code) {
          const { error } = await createClient().auth.exchangeCodeForSession(code);
          if (!error) return Response.redirect(target);
          console.error("Could not complete sign-in.", error);
        }
        return redirect({
          to: "/sign-in",
          search: { error: "callback", redirect: retry },
          statusCode: 302,
        });
      },
    },
  },
});
