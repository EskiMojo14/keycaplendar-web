import * as fs from "node:fs/promises";
import * as util from "node:util";

import { createClient } from "@supabase/supabase-js";
import * as v from "valibot";

import { promiseAllKeyed } from "#/utils";
import { connectDatabase } from "#e2e/fixtures/database";
import { getLocalSupabase } from "#e2e/fixtures/local-supabase";
import type { Database } from "#types/supabase";

import {
  createNames,
  deleteKeysets,
  keysetImagesRoot,
  raiseIssues,
  readCurrentState,
  readImportedIds,
  removeUnusedThumbnails,
  replaceHeldSavedSets,
  resolveIssues,
  uploadThumbnail,
  writeKeyset,
} from "./database";
import { readLegacyData, type RejectedSource } from "./legacy-source";
import { planDeletions, planKeysetWrites } from "./plan";
import { planSavedSets } from "./saved-sets";
import { copyThumbnails, importedThumbnailPath, isStoredCopy } from "./thumbnails";
import { type NameMatches, type ReviewIssue, transformLegacyKeysets } from "./transform";

const usage = `Usage: vpx ./scripts/legacy-migration/index.ts [--apply] [--remote] [--report <file>] [--max-deletions <n>]

Imports keysets and saved sets from the legacy Firebase project. Without --apply,
reports what would change and writes nothing. Targets local Supabase unless
--remote is given, which reads SUPABASE_URL, SUPABASE_SECRET_KEY and DATABASE_URL.`;

const { values: options } = util.parseArgs({
  options: {
    apply: { type: "boolean", default: false },
    remote: { type: "boolean", default: false },
    report: { type: "string" },
    "max-deletions": { type: "string", default: "25" },
    help: { type: "boolean", default: false },
  },
  strict: true,
});

if (options.help) {
  console.log(usage);
  process.exit(0);
}

const maxDeletions = Number(options["max-deletions"]);
if (!Number.isInteger(maxDeletions) || maxDeletions < 0) {
  throw new Error(`--max-deletions must be a whole number.\n\n${usage}`);
}

function readTarget() {
  if (!options.remote) {
    const local = getLocalSupabase();
    return { url: local.url, secretKey: local.serviceRoleKey, databaseUrl: local.databaseUrl };
  }
  // Tooling may read the process environment directly; see AGENTS.md.
  const env = v.parse(
    v.object({
      SUPABASE_URL: v.pipe(v.string(), v.url()),
      SUPABASE_SECRET_KEY: v.pipe(v.string(), v.minLength(1)),
      DATABASE_URL: v.pipe(v.string(), v.url()),
    }),
    process.env,
  );
  return {
    url: env.SUPABASE_URL,
    secretKey: env.SUPABASE_SECRET_KEY,
    databaseUrl: env.DATABASE_URL,
  };
}

function variantIssues(names: NameMatches) {
  return new Map(
    Array.from(names.variants, ([name, spellings]): [string, Array<ReviewIssue>] => [
      name,
      [
        {
          reason: "legacy_name_variants",
          details: `Legacy records also spell this ${spellings.map((spelling) => `"${spelling}"`).join(", ")}. Check they are the same and not a different record.`,
        },
      ],
    ]),
  );
}

const target = readTarget();
const supabase = createClient<Database>(target.url, target.secretKey, {
  auth: { persistSession: false, autoRefreshToken: false },
});
await using db = await connectDatabase(target.databaseUrl);
const signal = AbortSignal.timeout(10 * 60_000);

console.log(`Reading legacy data and ${options.remote ? target.url : "local Supabase"}…`);
const { legacy, current } = await promiseAllKeyed({
  legacy: readLegacyData(),
  current: readCurrentState(supabase, db, signal),
});

const transformed = transformLegacyKeysets(legacy.keysets, current);
const publicRoot = keysetImagesRoot(supabase);
const plan = planKeysetWrites({
  imported: transformed.keysets,
  current: current.keysets,
  importedIds: current.importedIds,
  isStoredCopy: (url, source) => isStoredCopy({ url, source, publicRoot }),
});
const deletions = planDeletions({
  importedIds: current.importedIds,
  sourceIds: legacy.keysetIds,
});
const plannedImportedIds = new Set([
  ...current.importedIds,
  ...plan.writes.map((write) => write.keysetId),
]).difference(new Set(deletions));

const rejected: Array<RejectedSource> = [...legacy.rejected, ...transformed.rejected];
const report = {
  target: options.remote ? target.url : "local",
  applied: options.apply,
  legacyKeysets: legacy.keysets.length,
  rejected,
  created: {
    profiles: transformed.profiles.created,
    designers: transformed.designers.created,
    vendors: transformed.vendors.created,
    colours: transformed.colours,
  },
  nameVariants: {
    profiles: Object.fromEntries(transformed.profiles.variants),
    designers: Object.fromEntries(transformed.designers.variants),
    vendors: Object.fromEntries(transformed.vendors.variants),
  },
  keysets: {
    created: plan.writes.filter((write) => write.isNew).map((write) => write.keysetId),
    updated: plan.writes
      .filter((write) => !write.isNew)
      .map((write) => ({
        id: write.keysetId,
        columns: write.changedColumns,
        listings: {
          inserted: write.listings.insert.length,
          updated: write.listings.update.length,
          deleted: write.listings.delete.length,
        },
      })),
    unchanged: plan.unchanged,
    deleted: deletions,
    failed: [] as Array<RejectedSource>,
  },
  issues: Object.fromEntries(plan.issues),
  savedSets: planSavedSets({
    savedSets: legacy.savedSets,
    importedIds: plannedImportedIds,
    accountEmails: current.accountEmails,
  }),
  legacyUsersWithoutEmail: legacy.usersWithoutEmail,
};

function printSummary() {
  const { keysets, created, savedSets } = report;
  console.log(
    [
      `Legacy keysets: ${report.legacyKeysets}, rejected: ${rejected.length}`,
      `Keysets: ${keysets.created.length} new, ${keysets.updated.length} changed, ${keysets.unchanged} unchanged, ${keysets.deleted.length} deleted, ${keysets.failed.length} failed`,
      `New records: ${created.profiles.length} profiles, ${created.designers.length} designers, ${created.vendors.length} vendors, ${created.colours.length} colour codes`,
      `Names merged from variant spellings: ${transformed.profiles.variants.size} profiles, ${transformed.designers.variants.size} designers, ${transformed.vendors.variants.size} vendors`,
      `Keysets with review issues: ${plan.issues.size}`,
      `Saved sets: ${savedSets.forAccounts} for existing accounts, ${savedSets.held} held, ${savedSets.dropped} dropped`,
      `Legacy users with saved sets but no email: ${report.legacyUsersWithoutEmail}`,
    ].join("\n"),
  );
}

async function writeReport() {
  if (!options.report) return;
  await fs.writeFile(options.report, `${JSON.stringify(report, null, 2)}\n`);
  console.log(`Wrote the report to ${options.report}.`);
}

if (deletions.length > maxDeletions) {
  printSummary();
  await writeReport();
  throw new Error(
    `The import would delete ${deletions.length} keysets, more than --max-deletions ${maxDeletions}. Check the legacy data, then rerun with a higher limit if this is expected.`,
  );
}

if (!options.apply) {
  printSummary();
  await writeReport();
  console.log("Dry run: nothing was written. Rerun with --apply to import.");
  process.exit(0);
}

await createNames(supabase, report.created);

const thumbnailSources = new Map(
  plan.writes
    .filter((write) => write.copyThumbnail)
    .map((write): [string, string] => [write.keysetId, write.thumbnailSource]),
);
const uniqueThumbnails = new Set(thumbnailSources.values()).size;
console.log(`Copying ${uniqueThumbnails} thumbnails…`);
const copies = await copyThumbnails({
  sources: thumbnailSources,
  upload: (path, bytes, contentType) => uploadThumbnail(supabase, path, bytes, contentType),
  onProgress: (done) => {
    if (done % 250 === 0) console.log(`  ${done} / ${uniqueThumbnails}`);
  },
});

// Import-owned copies that may no longer be used, by URL.
const replacedThumbnails = new Map<string, string>();
function noteReplacedThumbnail(url: string | undefined) {
  const path = url === undefined ? undefined : importedThumbnailPath(url, publicRoot);
  if (url !== undefined && path !== undefined) replacedThumbnails.set(url, path);
}

console.log(`Writing ${plan.writes.length} keysets…`);
for (const [index, write] of plan.writes.entries()) {
  const copy = copies.get(write.keysetId);
  if (copy?.success) {
    noteReplacedThumbnail(current.keysets.get(write.keysetId)?.thumbnail);
    write.columns.thumbnail = copy.url;
    write.seedColor = copy.seed;
  } else if (copy) {
    const issues = plan.issues.get(write.keysetId) ?? [];
    issues.push({
      reason: "legacy_thumbnail_unavailable",
      details: `The legacy thumbnail could not be copied, so the keyset still uses its legacy URL: ${copy.reason}.`,
    });
    plan.issues.set(write.keysetId, issues);
  }
  try {
    await writeKeyset(db, write);
  } catch (error) {
    report.keysets.failed.push({
      legacyId: write.keysetId,
      reason: error instanceof Error ? error.message : String(error),
    });
    if (write.isNew) plan.issues.delete(write.keysetId);
    if (copy?.success) noteReplacedThumbnail(copy.url);
  }
  if ((index + 1) % 250 === 0) console.log(`  ${index + 1} / ${plan.writes.length}`);
}

const failedIds = new Set(report.keysets.failed.map((failure) => failure.legacyId));
for (const keysetId of deletions) noteReplacedThumbnail(current.keysets.get(keysetId)?.thumbnail);
await deleteKeysets(supabase, deletions);
const removedThumbnails = await removeUnusedThumbnails(supabase, replacedThumbnails);
console.log(`Removed ${removedThumbnails} unused thumbnail copies.`);

// The import resolves these itself once the copy succeeds, so it reopens them
// when a later copy fails.
await raiseIssues(supabase, "keyset_id", plan.issues, {
  reopen: new Set(["legacy_thumbnail_unavailable"]),
});
await resolveIssues(
  supabase,
  "legacy_thumbnail_unavailable",
  [...copies]
    .filter(([keysetId, copy]) => copy.success && !failedIds.has(keysetId))
    .map(([keysetId]) => keysetId),
);
await raiseIssues(supabase, "designer_name", variantIssues(transformed.designers));
await raiseIssues(supabase, "vendor_name", variantIssues(transformed.vendors));
await raiseIssues(
  supabase,
  "vendor_name",
  new Map(
    transformed.vendors.created.map((name): [string, Array<ReviewIssue>] => [
      name,
      [{ reason: "missing_country", details: "Imported from the legacy site without a country." }],
    ]),
  ),
);
report.issues = Object.fromEntries(plan.issues);

report.savedSets = planSavedSets({
  savedSets: legacy.savedSets,
  importedIds: await readImportedIds(db),
  accountEmails: current.accountEmails,
});
await replaceHeldSavedSets(db, report.savedSets.rows);

printSummary();
await writeReport();
