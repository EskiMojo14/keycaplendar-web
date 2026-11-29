import { isAuthSessionMissingError } from "@supabase/supabase-js";
import { createServerFn } from "@tanstack/react-start";
import { setResponseHeader } from "@tanstack/react-start/server";

import { withSupabase } from "./supabase";

export const isSignedIn = createServerFn({ method: "GET" })
  .middleware([withSupabase])
  .handler(async ({ context }) => {
    setResponseHeader("Cache-Control", "private, no-store");
    const { data, error } = await context.supabase.auth.getClaims();
    if (error && !isAuthSessionMissingError(error)) throw error;
    return Boolean(data?.claims?.sub);
  });
