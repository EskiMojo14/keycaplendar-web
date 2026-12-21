import * as childProcess from "node:child_process";

import { e2eStack, resolveLocalStack } from "./fixtures/local-supabase";

/**
 * Ports for the E2E stack, apart from the development stack's ports in
 * supabase/config.jsonc. The stack keeps them, so only starting it needs them.
 */
const portOverrides = {
  SUPABASE_API_PORT: "55321",
  SUPABASE_DB_PORT: "55322",
  SUPABASE_DB_SHADOW_PORT: "55320",
  SUPABASE_DB_POOLER_PORT: "55329",
  SUPABASE_STUDIO_PORT: "55323",
  SUPABASE_LOCAL_SMTP_PORT: "55324",
  SUPABASE_ANALYTICS_PORT: "55327",
  SUPABASE_EDGE_RUNTIME_INSPECTOR_PORT: "55083",
};

const start = childProcess.spawnSync(
  "pnpm",
  [
    "exec",
    "supabase",
    "start",
    "--stack",
    resolveLocalStack(e2eStack),
    // Start every service now and keep it running, so tests do not wait on
    // a cold start or an idle stop.
    "--eager",
    "--exclude",
    "studio,analytics,realtime,functions,pooler",
  ],
  {
    stdio: "inherit",
    env: {
      ...process.env,
      ...portOverrides,
      // Tests seed what they need, so they must pass against any data.
      SUPABASE_DB_SEED_ENABLED: "false",
    },
  },
);
if (start.error) throw start.error;
process.exitCode = start.status ?? 1;
