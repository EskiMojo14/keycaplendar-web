import { defineConfig, devices } from "@playwright/test";

import { getE2eSupabase } from "./e2e/fixtures/local-supabase";

const supabase = getE2eSupabase();
const port = 3002;
const baseURL = `http://127.0.0.1:${port}`;

export default defineConfig({
  testDir: ".",
  testMatch: "**/*.e2e.test.ts",
  // Setting `testDir` turns this off, which would run the tests of nested worktrees.
  respectGitIgnore: true,
  globalSetup: "./e2e/global-setup.ts",
  forbidOnly: Boolean(process.env.CI),
  reporter: "list",
  outputDir: "test-results",
  use: {
    baseURL,
    trace: "retain-on-failure",
  },
  projects: [
    {
      name: "chromium",
      use: { ...devices["Desktop Chrome"], channel: "chromium" },
    },
  ],
  webServer: {
    command: `vp preview --host 127.0.0.1 --port ${port} --strictPort`,
    url: baseURL,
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
