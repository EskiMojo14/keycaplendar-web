import * as childProcess from "node:child_process";

import * as v from "valibot";

/** The managed local stack E2E tests use, apart from the development stack. */
export const e2eStack = "e2e";

const statusSchema = v.object({
  API_URL: v.pipe(v.string(), v.url()),
  ANON_KEY: v.pipe(v.string(), v.minLength(1)),
  SERVICE_ROLE_KEY: v.pipe(v.string(), v.minLength(1)),
  MAILPIT_URL: v.pipe(v.string(), v.url()),
  DB_URL: v.pipe(v.string(), v.url()),
});

const localHosts = ["127.0.0.1", "localhost", "[::1]"];

/**
 * Connection values for a local Supabase stack: the development stack unless
 * `stack` names another.
 */
export function getLocalSupabase({ stack }: { stack?: string } = {}) {
  const statusOutput = childProcess.execFileSync(
    "pnpm",
    [
      "exec",
      "supabase",
      "status",
      "--env",
      "--output-format",
      "json",
      ...(stack === undefined ? [] : ["--stack", stack]),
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
