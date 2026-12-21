import * as childProcess from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

import * as v from "valibot";

/** The managed local stack E2E tests use, apart from the development stack. */
export const e2eStack = "e2e";

/** The name the Supabase CLI gives a project's stack when none is named. */
export const developmentStack = "default";

const projectRoot = fs.realpathSync(path.resolve(import.meta.dirname, "../.."));

const stackListSchema = v.object({
  stacks: v.array(v.object({ id: v.string(), project_root: v.string(), name: v.string() })),
});

const resolvedStacks = new Map<string, string>();

/**
 * The stack to pass to the Supabase CLI for this project's stack named `name`.
 *
 * The CLI ties a stack to the Git branch it was started on and only finds it
 * by name on that branch. This finds it on any branch and returns its ID, so
 * one stack serves every branch. Before the stack exists, it returns `name`,
 * which creates the stack when passed to `supabase start`.
 */
export function resolveLocalStack(name: string) {
  const resolved = resolvedStacks.get(name);
  if (resolved !== undefined) return resolved;
  const listOutput = childProcess.execFileSync(
    "pnpm",
    ["exec", "supabase", "stack", "list", "--output-format", "json"],
    { encoding: "utf8", stdio: ["ignore", "pipe", "inherit"] },
  );
  const matches = v
    .parse(stackListSchema, JSON.parse(listOutput))
    .stacks.filter((stack) => stack.project_root === projectRoot && stack.name === name);
  if (matches.length > 1) {
    const ids = matches.map((stack) => stack.id.slice(0, 8));
    throw new Error(
      `Found ${matches.length} local Supabase stacks named "${name}" (${ids.join(", ")}), one per Git branch. ` +
        "Destroy the ones you no longer need with `pnpm exec supabase stack destroy --stack <id>`.",
    );
  }
  const stack = matches[0]?.id ?? name;
  resolvedStacks.set(name, stack);
  return stack;
}

const statusSchema = v.object({
  API_URL: v.pipe(v.string(), v.url()),
  ANON_KEY: v.pipe(v.string(), v.minLength(1)),
  SERVICE_ROLE_KEY: v.pipe(v.string(), v.minLength(1)),
  MAILPIT_URL: v.pipe(v.string(), v.url()),
  DB_URL: v.pipe(v.string(), v.url()),
});

const localHosts = ["127.0.0.1", "localhost", "[::1]"];

/**
 * Connection values for this project's local Supabase stack named `stack`: the
 * development stack unless another is named.
 */
export function getLocalSupabase({ stack = developmentStack }: { stack?: string } = {}) {
  const statusOutput = childProcess.execFileSync(
    "pnpm",
    [
      "exec",
      "supabase",
      "status",
      "--env",
      "--output-format",
      "json",
      "--stack",
      resolveLocalStack(stack),
    ],
    {
      encoding: "utf8",
      stdio: ["ignore", "pipe", "ignore"],
    },
  );
  const status = v.parse(statusSchema, JSON.parse(statusOutput));
  const url = new URL(status.API_URL);
  const mailpitUrl = new URL(status.MAILPIT_URL);
  const databaseUrl = new URL(status.DB_URL);
  if (
    [url, mailpitUrl].some(
      (address) => address.protocol !== "http:" || !localHosts.includes(address.hostname),
    ) ||
    !["postgres:", "postgresql:"].includes(databaseUrl.protocol) ||
    !localHosts.includes(databaseUrl.hostname)
  ) {
    throw new Error("Expected a local Supabase stack.");
  }
  return {
    url: url.origin,
    publishableKey: status.ANON_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
    mailpitUrl: mailpitUrl.origin,
    databaseUrl: databaseUrl.href,
  };
}

/** Connection values for the E2E stack; see docs/e2e-testing.md. */
export function getE2eSupabase() {
  return getLocalSupabase({ stack: e2eStack });
}
