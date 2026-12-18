import * as childProcess from "node:child_process";

import { getLocalSupabase } from "./fixtures/local-supabase";

const supabase = getLocalSupabase();
// Warnings and errors only: the asset list adds hundreds of lines to test output.
const build = childProcess.spawnSync("vp", ["build", "--logLevel", "warn"], {
  stdio: "inherit",
  env: {
    ...process.env,
    E2E: "true",
    VITE_E2E: "true",
    VITE_SUPABASE_URL: supabase.url,
    VITE_SUPABASE_PUBLISHABLE_KEY: supabase.publishableKey,
    SUPABASE_SECRET_KEY: supabase.serviceRoleKey,
  },
});
if (build.error) throw build.error;
if (build.status !== 0) throw new Error(`E2E build failed with status ${build.status}.`);
