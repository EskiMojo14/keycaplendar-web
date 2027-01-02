import { createServerClient, createBrowserClient } from "@supabase/ssr";
import { createClient as createSupabaseClient, PostgrestError } from "@supabase/supabase-js";
import {
  createIsomorphicFn,
  createServerOnlyFn,
  createMiddleware,
  createServerFn,
} from "@tanstack/react-start";
import { getCookies, setCookie, setResponseHeader } from "@tanstack/react-start/server";

import { sharedEnv, getServerEnv } from "#/shared/lib/env";
import type { Database } from "#types/supabase";

import { timedFetch } from "./server-timing";

export { batchQuery, iterateQuery } from "./pagination";

export function retryTransactionRollback(failureCount: number, error: Error) {
  return (
    failureCount < 2 &&
    error instanceof PostgrestError &&
    (error.code === "40P01" || error.code === "40001")
  );
}

/** Whether a database function found no row to change, which trying again can't fix. */
export function isMissingRowError(error: unknown) {
  return error instanceof PostgrestError && error.code === "P0002";
}

export const createClient = createIsomorphicFn()
  .client(() =>
    createBrowserClient<Database>(
      sharedEnv.VITE_SUPABASE_URL,
      sharedEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
    ),
  )
  .server(() =>
    createServerClient<Database>(
      sharedEnv.VITE_SUPABASE_URL,
      sharedEnv.VITE_SUPABASE_PUBLISHABLE_KEY,
      {
        global: { fetch: timedFetch },
        cookies: {
          getAll() {
            return Object.entries(getCookies()).map(([name, value]) => ({ name, value }));
          },
          setAll(cookies, headers) {
            cookies.forEach(({ name, value, options }) => {
              setCookie(name, value, options);
            });
            Object.entries(headers).forEach(([name, value]) => {
              setResponseHeader(name, value);
            });
          },
        },
      },
    ),
  );

export const withSupabase = createMiddleware().server(({ next }) =>
  next({
    context: {
      supabase: createClient(),
    },
  }),
);

export const createSupabaseServerFn = createServerFn().middleware([withSupabase]);

export const createAdminClient = createServerOnlyFn(() => {
  const serverEnv = getServerEnv();
  return createSupabaseClient<Database>(
    sharedEnv.VITE_SUPABASE_URL,
    serverEnv.SUPABASE_SECRET_KEY,
    {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
        detectSessionInUrl: false,
      },
    },
  );
});

export const withSupabaseAdmin = createMiddleware().server(({ next }) =>
  next({
    context: {
      supabaseAdmin: createAdminClient(),
    },
  }),
);

export const createSupabaseAdminServerFn = createServerFn().middleware([withSupabaseAdmin]);
