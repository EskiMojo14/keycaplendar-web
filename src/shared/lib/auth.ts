import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { getAccount } from "./account";
import { signedInFromClaims } from "./auth-claims";
import { withSupabase } from "./supabase";

export const getCurrentAccount = createServerFn({ method: "GET" })
  .middleware([withSupabase])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const result = await context.supabase.auth.getClaims();
    if (!signedInFromClaims(result) || !result.data) return null;
    const { claims } = result.data;
    return getAccount({
      id: claims.sub,
      email: claims.email,
      userMetadata: claims.user_metadata,
    });
  });
