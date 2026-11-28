import { createServerClient, createBrowserClient } from "@supabase/ssr";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { createIsomorphicFn, createServerOnlyFn } from "@tanstack/react-start";
import { getCookies, setCookie, setResponseHeader } from "@tanstack/react-start/server";

import { sharedEnv, getServerEnv } from "./env";

export const createClient = createIsomorphicFn()
  .client(() =>
    createBrowserClient(sharedEnv.VITE_SUPABASE_URL, sharedEnv.VITE_SUPABASE_PUBLISHABLE_KEY),
  )
  .server(() =>
    createServerClient(sharedEnv.VITE_SUPABASE_URL, sharedEnv.VITE_SUPABASE_PUBLISHABLE_KEY, {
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
    }),
  );

export const createAdminClient = createServerOnlyFn(() => {
  const serverEnv = getServerEnv();
  return createSupabaseClient(sharedEnv.VITE_SUPABASE_URL, serverEnv.SUPABASE_SECRET_KEY, {
    auth: {
      autoRefreshToken: false,
      persistSession: false,
      detectSessionInUrl: false,
    },
  });
});
