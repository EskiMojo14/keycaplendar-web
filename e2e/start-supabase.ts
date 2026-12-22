import * as childProcess from "node:child_process";

import { e2eStack, resolveLocalStack } from "./fixtures/local-supabase";

/**
 * Ports for the E2E stack, apart from the development stack's ports in
 * supabase/config.jsonc. They sit below the ephemeral port ranges of Linux
 * (32768–60999) and macOS (49152–65535), so an outgoing connection cannot hold
 * one when the stack starts. The stack keeps them, so only starting it needs
 * them.
 */
const portOverrides = {
  SUPABASE_API_PORT: "25321",
  SUPABASE_DB_PORT: "25322",
  SUPABASE_DB_SHADOW_PORT: "25320",
  SUPABASE_DB_POOLER_PORT: "25329",
  SUPABASE_STUDIO_PORT: "25323",
  SUPABASE_LOCAL_SMTP_PORT: "25324",
  SUPABASE_ANALYTICS_PORT: "25327",
  SUPABASE_EDGE_RUNTIME_INSPECTOR_PORT: "25083",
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
      // Tests seed what they need.
      SUPABASE_DB_SEED_ENABLED: "false",
    },
  },
);
if (start.error) throw start.error;
process.exitCode = start.status ?? 1;
