import * as childProcess from "node:child_process";

import { developmentStack, resolveLocalStack } from "#e2e/fixtures/local-supabase";

// Start the development stack by ID when it exists, so every Git branch shares
// one stack rather than `supabase start` creating one per branch.
const start = childProcess.spawnSync(
  "pnpm",
  ["exec", "supabase", "start", "--stack", resolveLocalStack(developmentStack)],
  { stdio: "inherit" },
);
if (start.error) throw start.error;
process.exitCode = start.status ?? 1;
