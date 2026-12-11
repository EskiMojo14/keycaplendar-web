import { createServerClient, createBrowserClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import {
  createIsomorphicFn,
  createServerOnlyFn,
  createMiddleware,
  createServerFn,
} from "@tanstack/react-start";
import { getCookies, setCookie, setResponseHeader } from "@tanstack/react-start/server";

import type { Database } from "#types/supabase";

import { sharedEnv, getServerEnv } from "./env";

/**
 * Creates an isomorphic Supabase client that works both on the server and in the browser.
 */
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

/**
 * Creates a Supabase admin client that should only be used on the server.
 */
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

// Keep this at or below api.max_rows; a server-truncated page would look final.
const batchSize = 1000;

type BatchQuery<T> = {
  range(
    from: number,
    to: number,
  ): {
    abortSignal(signal: AbortSignal): {
      throwOnError(): PromiseLike<{ data: Array<T> }>;
    };
  };
};

export async function* iterateQuery<T>(query: BatchQuery<T>, signal: AbortSignal) {
  for (let offset = 0; ; offset += batchSize) {
    const { data } = await query
      .range(offset, offset + batchSize - 1)
      .abortSignal(signal)
      .throwOnError();
    yield* data;
    if (data.length < batchSize) break;
  }
}

/**
 * Fetches all rows from a Supabase query in successive 1000-row ranges.
 */
export function batchQuery<T>(query: BatchQuery<T>, signal: AbortSignal) {
  return Array.fromAsync(iterateQuery(query, signal));
}
