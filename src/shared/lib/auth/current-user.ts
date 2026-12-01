import { createMiddleware } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { withSupabase } from "#/shared/lib/supabase";

import { signedInFromClaims } from "./auth-claims";

export const withCurrentUser = createMiddleware()
  .middleware([withSupabase])
  .server(async ({ context, next }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const result = await context.supabase.auth.getClaims();
    const currentUser = signedInFromClaims(result) && result.data ? result.data.claims : null;
    return next({ context: { currentUser } });
  });

export const requireCurrentUser = createMiddleware()
  .middleware([withCurrentUser])
  .server(({ context, next }) => {
    if (!context.currentUser) throw new Response("Sign-in required", { status: 401 });
    return next({ context: { currentUser: context.currentUser } });
  });
