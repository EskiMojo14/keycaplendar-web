import { createFileRoute } from "@tanstack/react-router";
import { setResponseHeader } from "@tanstack/react-start/server";

import { createClient } from "#/shared/lib/supabase";

export const Route = createFileRoute("/auth/callback")({
  server: {
    handlers: {
      GET: async ({ request }) => {
        setResponseHeader("Cache-Control", "private, no-store");
        const url = new URL(request.url);
        const code = url.searchParams.get("code");
        if (code && !url.searchParams.has("error")) {
          const supabase = createClient();
          const { error } = await supabase.auth.exchangeCodeForSession(code);
          if (!error) return Response.redirect(new URL("/", url));
          console.error("Could not complete sign-in.", error);
        }
        const signIn = new URL("/sign-in", url);
        signIn.searchParams.set("error", "callback");
        return Response.redirect(signIn);
      },
    },
  },
});
