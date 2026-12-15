import * as crypto from "node:crypto";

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

export type TestUser = { id: string; email: string; password: string };
type AuthFixtures = { testUser: TestUser; signedIn: void };

async function deleteTestUser(admin: SupabaseClient, userId: string) {
  const { error } = await admin.auth.admin.deleteUser(userId);
  // Tests may delete their own account.
  if (error && error.code !== "user_not_found") throw error;
}

export const testUserFixtures: Fixtures<
  { testUser: TestUser },
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  testUser: async ({ baseURL }, provide) => {
    if (!baseURL) throw new Error("An E2E base URL is required.");
    const supabase = getLocalSupabase();
    const admin = createClient(supabase.url, supabase.serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const email = `e2e-${crypto.randomUUID()}@example.com`;
    const password = crypto.randomUUID();
    const { data, error } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
    if (error) throw error;

    try {
      await provide({ id: data.user.id, email, password });
    } finally {
      await deleteTestUser(admin, data.user.id);
    }
  },
};

export const authenticationFixtures: Fixtures<
  AuthFixtures,
  object,
  PlaywrightTestArgs & PlaywrightTestOptions,
  PlaywrightWorkerArgs & PlaywrightWorkerOptions
> = {
  ...testUserFixtures,
  signedIn: [
    async ({ page, baseURL, testUser }, provide) => {
      if (!baseURL) throw new Error("An E2E base URL is required.");
      const supabase = getLocalSupabase();
      const cookies = new Map<string, string>();
      const client = createServerClient(supabase.url, supabase.publishableKey, {
        cookies: {
          getAll: () => Array.from(cookies, ([name, value]) => ({ name, value })),
          setAll: (updates) => {
            for (const { name, value } of updates) cookies.set(name, value);
          },
        },
      });
      const { error } = await client.auth.signInWithPassword(testUser);
      if (error) throw error;
      const browserCookies = Array.from(cookies, ([name, value]) => ({
        name,
        value,
        url: baseURL,
      }));
      await page.context().addCookies(browserCookies);
      await provide();
    },
    { auto: true },
  ],
};
