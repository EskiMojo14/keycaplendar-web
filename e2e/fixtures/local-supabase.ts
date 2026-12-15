import * as childProcess from "node:child_process";

import * as v from "valibot";

const statusSchema = v.object({
  API_URL: v.pipe(v.string(), v.url()),
  ANON_KEY: v.pipe(v.string(), v.minLength(1)),
  SERVICE_ROLE_KEY: v.pipe(v.string(), v.minLength(1)),
  MAILPIT_URL: v.pipe(v.string(), v.url()),
  DB_URL: v.pipe(v.string(), v.url()),
});

export function getLocalSupabase() {
  const statusOutput = childProcess.execFileSync(
    "pnpm",
    ["exec", "supabase", "status", "-o", "json"],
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
      (address) =>
        address.protocol !== "http:" ||
        !["127.0.0.1", "localhost", "[::1]"].includes(address.hostname),
    ) ||
    !["postgres:", "postgresql:"].includes(databaseUrl.protocol) ||
    !["127.0.0.1", "localhost", "[::1]"].includes(databaseUrl.hostname)
  ) {
    throw new Error("End-to-end tests require a local Supabase instance.");
  }
  return {
    url: url.origin,
    publishableKey: status.ANON_KEY,
    serviceRoleKey: status.SERVICE_ROLE_KEY,
    mailpitUrl: mailpitUrl.origin,
    databaseUrl: databaseUrl.href,
  };
}
