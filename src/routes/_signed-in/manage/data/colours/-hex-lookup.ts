import { queryOptions } from "@tanstack/react-query";
import { createServerFn } from "@tanstack/react-start";
import * as v from "valibot";

import { requireCurrentUser } from "#/shared/lib/auth/current-user";
import { withSupabaseAdmin } from "#/shared/lib/supabase";

import { lookUpStoredColourHex } from "./-hex-lookup.server";

/**
 * The hex approximation the stored lookup gives a colour, or `null`. Only
 * editors may ask, one code at a time, so the lookup itself is never sent.
 */
export const lookUpColourHexFn = createServerFn({ method: "GET" })
  .middleware([requireCurrentUser, withSupabaseAdmin])
  .validator(
    v.object({
      system_name: v.pipe(v.string(), v.nonEmpty()),
      code: v.pipe(v.string(), v.trim(), v.nonEmpty()),
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: roles, error } = await context.supabase.rpc("current_roles");
    if (error) throw error;
    if (!roles.some((role) => role === "editor" || role === "admin")) {
      throw new Response("Editor access required", { status: 403 });
    }
    return lookUpStoredColourHex(context.supabaseAdmin, data);
  });

export function lookUpColourHex({ system_name, code }: { system_name: string; code: string }) {
  return queryOptions({
    queryKey: ["colour-hex-lookup", system_name, code],
    queryFn: ({ signal }) => lookUpColourHexFn({ data: { system_name, code }, signal }),
    staleTime: 10 * 60 * 1000,
  });
}
