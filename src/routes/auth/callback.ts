import { createFileRoute } from "@tanstack/react-router";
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
        const code = url.searchParams.get("code");
        if (code && !url.searchParams.has("error")) {
          const supabase = createClient();
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error) return Response.redirect(target);
          console.error("Could not complete sign-in.", error);
        }
        const signIn = new URL("/sign-in", url);
        signIn.searchParams.set("error", "callback");
        if (destination) {
          // A path starting with // would otherwise be parsed as a host on retry.
          const path = target.pathname.startsWith("//") ? `/.${target.pathname}` : target.pathname;
          signIn.searchParams.set("redirect", `${path}${target.search}${target.hash}`);
        }
        return Response.redirect(signIn);
      },
    },
  },
});
