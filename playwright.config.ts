import { defineConfig, devices } from "@playwright/test";

import { getE2eSupabase } from "./e2e/fixtures/local-supabase";

const supabase = getE2eSupabase();
const port = 3002;
const baseURL = `http://127.0.0.1:${port}`;
const crossBrowser = /@cross-browser/;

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
    // These run only the tagged tests. See "Cross-browser tests" in docs/e2e-testing.md.
    { name: "firefox", grep: crossBrowser, use: devices["Desktop Firefox"] },
    { name: "webkit", grep: crossBrowser, use: devices["Desktop Safari"] },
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
