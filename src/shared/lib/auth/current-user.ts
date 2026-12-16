import { createMiddleware } from "@tanstack/react-start";
import { getCookies, setResponseHeader } from "@tanstack/react-start/server";

import { sharedEnv } from "#/shared/lib/env";
import { withSupabase } from "#/shared/lib/supabase";

import { signedInFromClaims } from "./auth-claims";

/** Supabase stores the session in this cookie, or in chunks suffixed `.0`, `.1`, and so on. */
export function authCookieName() {
  const [projectRef] = new URL(sharedEnv.VITE_SUPABASE_URL).hostname.split(".");
  return `sb-${projectRef}-auth-token`;
}

export function isAuthCookie(name: string) {
  return name.startsWith(authCookieName());
}

export const withCurrentUser = createMiddleware()
  .middleware([withSupabase])
  .server(async ({ context, next }) => {
    const result = await context.supabase.auth.getClaims();
    const currentUser = signedInFromClaims(result) && result.data ? result.data.claims : null;
    // Signed-out documents may be shared at the CDN; see `htmlCacheMiddleware`.
    if (currentUser || Object.keys(getCookies()).some(isAuthCookie)) {
      setResponseHeader("Cache-Control", "private, no-store");
    }
    return next({ context: { currentUser } });
  });

export const requireCurrentUser = createMiddleware()
  .middleware([withCurrentUser])
  .server(({ context, next }) => {
    if (!context.currentUser) throw new Response("Sign-in required", { status: 401 });
    return next({ context: { currentUser: context.currentUser } });
  });
