import { randomUUID } from "node:crypto";

import type {
  Fixtures,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
} from "@playwright/test";
import { createServerClient } from "@supabase/ssr";
import { createClient } from "@supabase/supabase-js";
import type { SupabaseClient } from "@supabase/supabase-js";

import { getLocalSupabase } from "./local-supabase";

async function deleteTestUser(admin: SupabaseClient, userId: string) {
  const { error } = await admin.auth.admin.deleteUser(userId);
  if (error) throw error;
}

export const authenticationFixtures: Fixtures<
  { signedIn: void },
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  signedIn: [
    async ({ page, baseURL }, provide) => {
      if (!baseURL) throw new Error("An E2E base URL is required.");
      const supabase = getLocalSupabase();
      const admin = createClient(supabase.url, supabase.serviceRoleKey, {
        auth: { autoRefreshToken: false, persistSession: false },
      });
      const email = `e2e-${randomUUID()}@example.com`;
      const password = randomUUID();
      const { data, error } = await admin.auth.admin.createUser({
        email,
        password,
        email_confirm: true,
      });
      if (error) throw error;

      try {
        const cookies = new Map<string, string>();
        const client = createServerClient(supabase.url, supabase.publishableKey, {
          cookies: {
            getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
            setAll: (updates) => {
              for (const { name, value } of updates) cookies.set(name, value);
            },
          },
        });
        const { error: signInError } = await client.auth.signInWithPassword({ email, password });
        if (signInError) throw signInError;
        const browserCookies = Array.from(cookies, ([name, value]) => ({
          name,
          value,
          url: baseURL,
        }));
        await page.context().addCookies(browserCookies);
        await provide();
      } finally {
        await deleteTestUser(admin, data.user.id);
      }
    },
    { auto: true },
  ],
};
