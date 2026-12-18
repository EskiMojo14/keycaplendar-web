import { createFileRoute } from "@tanstack/react-router";
import { deleteCookie, getCookie, setResponseHeader } from "@tanstack/react-start/server";

import {
  getReturnDestination,
  returnDestinationCookie,
} from "#/shared/lib/auth/return-destination";
import { createClient } from "#/shared/lib/supabase";

/** Completes OAuth with its PKCE code, or an emailed link with its token hash. */
function completeSignIn(url: URL) {
  const code = url.searchParams.get("code");
  if (code) return createClient().auth.exchangeCodeForSession(code);
  // Emailed links carry a token hash rather than a code, so they work in any browser.
  const tokenHash = url.searchParams.get("token_hash");
  if (tokenHash && url.searchParams.get("type") === "email") {
    return createClient().auth.verifyOtp({ token_hash: tokenHash, type: "email" });
  }
  return null;
}

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        setResponseHeader("Cache-Control", "private, no-store");
        const url = new URL(request.url);
        const destination = getCookie(returnDestinationCookie);
        deleteCookie(returnDestinationCookie, { path: "/auth/callback" });
        const target = getReturnDestination(destination, url);
        const result = url.searchParams.has("error") ? null : await completeSignIn(url);
        if (result && !result.error) return Response.redirect(target);
        if (result?.error) console.error("Could not complete sign-in.", result.error);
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
