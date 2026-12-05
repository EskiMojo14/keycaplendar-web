import { defineConfig, devices } from "@playwright/test";

import { getLocalSupabase } from "./e2e/fixtures/local-supabase";

const supabase = getLocalSupabase();

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.test.ts",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  outputDir: "test-results",
  use: {
    baseURL: "http://127.0.0.1:3001",
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: {
    command: "vp preview --host 127.0.0.1 --port 3001 --strictPort",
    url: "http://127.0.0.1:3001",
    reuseExistingServer: false,
    env: {
      E2E: "true",
      VITE_E2E: "true",
      VITE_SUPABASE_URL: supabase.url,
      VITE_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
      SUPABASE_SECRET_KEY: supabase.serviceRoleKey,
    },
    timeout: 120_000,
  },
});
