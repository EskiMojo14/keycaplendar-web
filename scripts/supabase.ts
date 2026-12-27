import * as childProcess from "node:child_process";

import { developmentStack, resolveLocalStack } from "#e2e/fixtures/local-supabase";

// Run any Supabase CLI command against the development stack, whichever Git
// branch started it. The CLI otherwise looks for a stack per branch, and
// `supabase start` creates one. Arguments go to the CLI unchanged, so its own
// `--stack` still selects another stack.
const supabase = childProcess.spawnSync("pnpm", ["exec", "supabase", ...process.argv.slice(2)], {
  stdio: "inherit",
  env: { ...process.env, SUPABASE_STACK: resolveLocalStack(developmentStack) },
});
if (supabase.error) throw supabase.error;
process.exitCode = supabase.status ?? 1;
