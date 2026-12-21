import * as childProcess from "node:child_process";
import * as events from "node:events";
import * as fs from "node:fs/promises";
import * as os from "node:os";
import * as path from "node:path";
import * as readline from "node:readline/promises";
import * as util from "node:util";

import pMap from "p-map";
import * as v from "valibot";

import { connectDatabase } from "#e2e/fixtures/database";

import { readEnvOrAsk } from "./prompt";
import { createSecretClient, readSupabaseTarget } from "./supabase-target";

const usage = `Usage: vpx ./scripts/pull-prod-data.ts [--storage] [--yes]

Replaces the local Supabase database with the production data. Reads the
production session pooler connection string from DATABASE_URL, or asks for it
without echoing it.

Resets local Supabase to the last migration production has applied, loads the
production data, then applies the newer local migrations. Everything in the
local database is lost, including the seeded catalogue and test admin.

  --storage  Also copy the stored files, such as avatars, which needs
             SUPABASE_URL and SUPABASE_SECRET_KEY too, asked for if unset.
             Keyset images are stored as production URLs, so they show
             without it.
  --yes      Do not ask for confirmation.`;

const { values: options } = util.parseArgs({
  options: {
    storage: { type: "boolean", default: false },
    yes: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
  strict: true,
});

if (options.help) {
  console.log(usage);
  process.exit(0);
}

const url = v.pipe(v.string(), v.url());
const remote = {
  databaseUrl: v.parse(url, await readEnvOrAsk("DATABASE_URL", { secret: true })),
};
const remoteStorageTarget = options.storage
  ? {
      url: v.parse(url, await readEnvOrAsk("SUPABASE_URL", { secret: false })),
      secretKey: await readEnvOrAsk("SUPABASE_SECRET_KEY", { secret: true }),
    }
  : undefined;
const local = await readSupabaseTarget(false);

async function run(command: string, args: Array<string>, env?: NodeJS.ProcessEnv) {
  const child = childProcess.spawn(command, args, { stdio: "inherit", env });
  const [exitCode] = await events.once(child, "close");
  if (exitCode !== 0) throw new Error(`${command} exited with code ${exitCode}.`);
}

const supabase = (...args: Array<string>) => run("pnpm", ["exec", "supabase", ...args]);

/** Migration versions production has applied, oldest first. */
async function readRemoteMigrations() {
  await using client = await connectDatabase(remote.databaseUrl);
  const { rows } = await client.sql<{ version: string }>`
    SELECT version FROM supabase_migrations.schema_migrations ORDER BY version
  `;
  return rows.map(({ version }) => version);
}

async function readLocalMigrations() {
  const files = await fs.readdir(path.resolve(import.meta.dirname, "../supabase/migrations"));
  return files
    .filter((file) => file.endsWith(".sql"))
    .map((file) => file.split("_", 1)[0]!)
    .toSorted();
}

const [remoteMigrations, localMigrations] = await Promise.all([
  readRemoteMigrations(),
  readLocalMigrations(),
]);
const missing = remoteMigrations.filter((version) => !localMigrations.includes(version));
if (missing.length) {
  throw new Error(
    `Production has applied migrations this checkout lacks: ${missing.join(", ")}. Update the branch first.`,
  );
}
const remoteVersion = remoteMigrations.at(-1);
if (remoteVersion === undefined) throw new Error("Production has no applied migrations.");
const unapplied = localMigrations.filter(
  (version) => version < remoteVersion && !remoteMigrations.includes(version),
);
if (unapplied.length) {
  console.warn(
    `These local migrations are older than production's latest but not applied there, so they run before the data loads: ${unapplied.join(", ")}.`,
  );
}

if (!options.yes) {
  const prompt = readline.createInterface({ input: process.stdin, output: process.stdout });
  const answer = await prompt.question(
    `Replace everything in the local database with data from ${new URL(remote.databaseUrl).host}? [y/N] `,
  );
  prompt.close();
  if (!/^y(es)?$/i.test(answer.trim())) process.exit(1);
}

await using workDir = await fs.mkdtempDisposable(path.join(os.tmpdir(), "prod-data-"));
const dumpFile = path.join(workDir.path, "data.sql");
console.log("Dumping the production data…");
// Pass the password through the environment: other local processes can read
// command-line arguments.
const dumpUrl = new URL(remote.databaseUrl);
const dumpPassword = decodeURIComponent(dumpUrl.password);
dumpUrl.password = "";
await run(
  "pnpm",
  [
    "exec",
    "supabase",
    "db",
    "dump",
    `--remote=${dumpUrl}`,
    "--data-only",
    "--use-copy",
    // Vector buckets belong to Supabase's storage admin, which the local
    // postgres role cannot write to; the project does not use them.
    "--exclude",
    "storage.buckets_vectors",
    "--exclude",
    "storage.vector_indexes",
    "--file",
    dumpFile,
  ],
  { ...process.env, PGPASSWORD: dumpPassword },
);

// The dump quotes every identifier and has a COPY for every table it covers,
// even empty ones, so these are the tables to empty before loading it.
const tables = new Set(
  Array.from(
    (await fs.readFile(dumpFile, "utf8")).matchAll(/^COPY ("(?:[^"]|"")+"\."(?:[^"]|"")+") /gm),
    ([, table]) => table!,
  ),
);
if (!tables.size) throw new Error("The dump has no tables.");

console.log(`Resetting the local database to migration ${remoteVersion}…`);
await supabase("db", "reset", "--no-seed", "--version", remoteVersion);

console.log("Loading the production data…");
await run("psql", [
  local.databaseUrl,
  "-X",
  "--quiet",
  "-v",
  "ON_ERROR_STOP=1",
  "--single-transaction",
  // Migrations insert some rows, such as storage buckets, which the dump would
  // duplicate. Replica mode skips triggers, as the dump does.
  "-c",
  "SET session_replication_role = replica",
  "-c",
  // Local storage can be newer than production's, with tables the dump lacks
  // that reference tables it fills. They are empty after the reset.
  `TRUNCATE ${[...tables].join(", ")} CASCADE`,
  "-f",
  dumpFile,
]);

// Production has no placeholder admin, which the E2E suite needs; see
// docs/e2e-testing.md. The seed is idempotent and only adds the placeholder.
console.log("Adding the local test admin…");
await run("psql", [
  local.databaseUrl,
  "-X",
  "--quiet",
  "-v",
  "ON_ERROR_STOP=1",
  "-f",
  path.resolve(import.meta.dirname, "../supabase/local-test-admin-seed.sql"),
]);

if (localMigrations.at(-1)! > remoteVersion) {
  console.log("Applying the newer local migrations…");
  await supabase("migration", "up");
}

if (remoteStorageTarget) {
  await using client = await connectDatabase(local.databaseUrl);
  const { rows: objects } = await client.sql<{ bucket_id: string; name: string }>`
    SELECT bucket_id, name FROM storage.objects ORDER BY bucket_id, name
  `;
  const remoteStorage = createSecretClient(remoteStorageTarget).storage;
  const localStorage = createSecretClient(local).storage;
  console.log(`Copying ${objects.length} stored files…`);
  const failures: Array<string> = [];
  let settled = 0;
  // A terminal shows a count updated in place; other output gets a line
  // every 100 files, so logs stay short.
  function reportProgress() {
    const line = `Copied ${settled - failures.length} of ${objects.length} files${
      failures.length ? `, ${failures.length} failed` : ""
    }`;
    if (process.stdout.isTTY) {
      process.stdout.write(`\r${line}`);
      if (settled === objects.length) process.stdout.write("\n");
    } else if (settled % 100 === 0 || settled === objects.length) {
      console.log(line);
    }
  }
  await pMap(
    objects,
    async ({ bucket_id: bucket, name }) => {
      try {
        const download = await remoteStorage.from(bucket).download(name);
        if (download.error) {
          failures.push(`${bucket}/${name}: ${download.error.message}`);
          return;
        }
        const { error } = await localStorage
          .from(bucket)
          .upload(name, download.data, { contentType: download.data.type, upsert: true });
        if (error) failures.push(`${bucket}/${name}: ${error.message}`);
      } finally {
        settled++;
        reportProgress();
      }
    },
    { concurrency: 8 },
  );
  if (failures.length) {
    console.warn(`Could not copy ${failures.length} files:\n${failures.join("\n")}`);
    process.exitCode = 1;
  }
}

console.log("Done. Sign in with your own account; local Supabase delivers its email to Mailpit.");
