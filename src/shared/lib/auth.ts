import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { signedInFromClaims } from "./auth-claims";
import { withSupabase } from "./supabase";

export const isSignedIn = createServerFn({ method: "GET" })
  .middleware([withSupabase])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    return signedInFromClaims(await context.supabase.auth.getClaims());
  });
