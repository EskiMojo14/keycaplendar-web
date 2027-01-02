import * as fs from "node:fs/promises";
import * as util from "node:util";

import { promiseAllKeyed, unsafeKeys } from "#/utils";
import { connectDatabase } from "#e2e/fixtures/database";

import {
  type ColourHexLookup,
  downloadColourHexLookup,
  fillMissingHex,
  matchMissingHex,
  readColourHexLookup,
} from "../colour-hex/lookup";
import { createSecretClient, readSupabaseTarget } from "../supabase-target";
import {
  createNames,
  deleteEmptyProfiles,
  deleteKeysets,
  deleteUnusedVendors,
  downloadImage,
  keysetImagesRoot,
  readCurrentState,
  readImportedIds,
  removeUnusedImages,
  replaceHeldSavedSets,
  syncIssues,
  uploadImage,
  writeKeyset,
} from "./database";
import {
  copyImages,
  type ImageCopy,
  importedImagePath,
  isCurrentCopy,
  isStoredCopy,
  storedSalesGraphs,
} from "./images";
import { readLegacyData, type RejectedSource } from "./legacy-source";
import {
  type ImageColumn,
  imageColumns,
  planDeletions,
  planEmptiedProfiles,
  planKeysetWrites,
} from "./plan";
import { planSavedSets } from "./saved-sets";
import { type NameMatches, type ReviewIssue, transformLegacyKeysets } from "./transform";

const usage = `Usage: vpx ./scripts/legacy-migration/index.ts [--apply] [--remote] [--report <file>] [--max-deletions <n>] [--colour-hex <file> | --stored-colour-hex]

Imports keysets and saved sets from the legacy Firebase project. Without --apply,
reports what would change and writes nothing. Targets local Supabase unless
--remote is given, which reads SUPABASE_URL, SUPABASE_SECRET_KEY and DATABASE_URL,
or asks for them when unset.
--colour-hex gives colours without a hex the values from a lookup file built by
scripts/colour-hex/build-lookup.ts; --stored-colour-hex uses the lookup it
uploaded to the target, if there is one.`;

const { values: options } = util.parseArgs({
  options: {
    apply: { type: "boolean", default: false },
    remote: { type: "boolean", default: false },
    report: { type: "string" },
    "max-deletions": { type: "string", default: "25" },
    "colour-hex": { type: "string" },
    "stored-colour-hex": { type: "boolean", default: false },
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

/** Saved-set counts for the report, which leaves out the owners' email addresses. */
function savedSetCounts({ dropped, forAccounts, held }: ReturnType<typeof planSavedSets>) {
  return { dropped, forAccounts, held };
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

if (options["colour-hex"] !== undefined && options["stored-colour-hex"]) {
  throw new Error(`Pass --colour-hex or --stored-colour-hex, not both.\n\n${usage}`);
}

const target = await readSupabaseTarget(options.remote);
const supabase = createSecretClient(target);

async function readColourHex(): Promise<ColourHexLookup | undefined> {
  if (options["colour-hex"] !== undefined) return readColourHexLookup(options["colour-hex"]);
  if (!options["stored-colour-hex"]) return undefined;
  const stored = await downloadColourHexLookup(supabase);
  if (!stored) console.log("No colour hex lookup is stored, so new colour codes get no hex.");
  return stored;
}
const colourHexLookup = await readColourHex();
await using db = await connectDatabase(target.databaseUrl);
const signal = AbortSignal.timeout(10 * 60_000);

console.log(`Reading legacy data and ${options.remote ? target.url : "local Supabase"}…`);
const { legacy, current } = await promiseAllKeyed({
  legacy: readLegacyData(),
  current: readCurrentState(supabase, db, signal),
});

const transformed = transformLegacyKeysets(legacy.keysets, current, { colourHexLookup });
const publicRoot = keysetImagesRoot(supabase);
const plan = planKeysetWrites({
  imported: transformed.keysets,
  current: current.keysets,
  importedIds: current.importedIds,
  isStoredCopy: (url, source, kind) => isStoredCopy({ url, source, kind, publicRoot }),
  isCurrentCopy: (url, source, kind) => isCurrentCopy({ url, source, kind, publicRoot }),
  regionalVendors: transformed.regionalVendors,
});
const deletions = planDeletions({
  importedIds: current.importedIds,
  sourceIds: legacy.keysetIds,
});
const emptiedProfiles = planEmptiedProfiles({
  current: current.keysets,
  writes: plan.writes,
  deletions,
});
const plannedImportedIds = new Set([
  ...current.importedIds,
  ...plan.writes.map((write) => write.keysetId),
]).difference(new Set(deletions));

function countImagesToCopy(column: ImageColumn) {
  return new Set(plan.writes.flatMap((write) => write.imageSources[column] ?? [])).size;
}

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
  deletedProfiles: emptiedProfiles,
  regionalVendors: Object.fromEntries(transformed.regionalVendors),
  /** Legacy regions that match no known region, with how many listings use each. */
  unknownRegions: Object.fromEntries(transformed.unknownRegions),
  /** Regional vendors merged into their base vendor that no listing uses any more. */
  deletedVendors: [] as Array<string>,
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
  imagesToCopy: {
    thumbnail: countImagesToCopy("thumbnail"),
    square_thumbnail: countImagesToCopy("square_thumbnail"),
    sales_graph: countImagesToCopy("sales_graph"),
  } satisfies Record<ImageColumn, number>,
  issues: Object.fromEntries(plan.issues),
  savedSets: savedSetCounts(
    planSavedSets({
      savedSets: legacy.savedSets,
      importedIds: plannedImportedIds,
      accountEmails: current.accountEmails,
    }),
  ),
  legacyUsersWithoutEmail: legacy.usersWithoutEmail,
};

function printSummary() {
  const { keysets, created, savedSets } = report;
  console.log(
    [
      `Legacy keysets: ${report.legacyKeysets}, rejected: ${rejected.length}`,
      `Keysets: ${keysets.created.length} new, ${keysets.updated.length} changed, ${keysets.unchanged} unchanged, ${keysets.deleted.length} deleted, ${keysets.failed.length} failed`,
      `New records: ${created.profiles.length} profiles, ${created.designers.length} designers, ${created.vendors.length} vendors, ${created.colours.length} colour codes`,
      ...(colourHexLookup
        ? [
            `New colour codes with a hex from the lookup: ${
              matchMissingHex(
                colourHexLookup,
                created.colours.map((colour) => ({
                  system_name: colour.system_name,
                  code: colour.color_code,
                })),
              ).found.length
            }`,
          ]
        : []),
      `Profiles left without keysets, deleted: ${report.deletedProfiles.length}`,
      `Regional vendor names merged into their base vendor: ${transformed.regionalVendors.size}`,
      `Unknown regions, not imported: ${
        Array.from(
          transformed.unknownRegions,
          ([name, listings]) => `"${name}" (${listings})`,
        ).join(", ") || "none"
      }`,
      `Names merged from variant spellings: ${transformed.profiles.variants.size} profiles, ${transformed.designers.variants.size} designers, ${transformed.vendors.variants.size} vendors`,
      `Images to copy: ${report.imagesToCopy.thumbnail} thumbnails, ${report.imagesToCopy.square_thumbnail} square thumbnails, ${report.imagesToCopy.sales_graph} sales graphs`,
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
if (colourHexLookup) {
  const { found } = await fillMissingHex(db, { lookup: colourHexLookup, apply: true });
  console.log(`Gave ${found.length} colour codes a hex from the lookup.`);
}

const imageLabels = {
  thumbnail: {
    singular: "thumbnail",
    plural: "thumbnails",
    unavailable: "legacy_thumbnail_unavailable",
  },
  square_thumbnail: {
    singular: "square thumbnail",
    plural: "square thumbnails",
    unavailable: "legacy_square_thumbnail_unavailable",
  },
  sales_graph: {
    singular: "sales graph",
    plural: "sales graphs",
    unavailable: "legacy_sales_graph_unavailable",
  },
} satisfies Record<ImageColumn, { singular: string; plural: string; unavailable: string }>;

const findStoredSalesGraph = storedSalesGraphs(
  current.keysets.values().flatMap((keyset) => keyset.sales_images.map((image) => image.url)),
  publicRoot,
);
const copies = new Map<ImageColumn, Map<string, ImageCopy>>();
for (const column of unsafeKeys(imageColumns)) {
  const sources = new Map(
    plan.writes.flatMap((write): Array<[string, string]> => {
      const source = write.imageSources[column];
      return source === undefined ? [] : [[write.keysetId, source]];
    }),
  );
  const unique = new Set(sources.values()).size;
  console.log(`Copying ${unique} ${imageLabels[column].plural}…`);
  copies.set(
    column,
    await copyImages({
      kind: imageColumns[column],
      sources,
      findStoredSalesGraph,
      download: (path) => downloadImage(supabase, path),
      upload: (path, bytes, contentType) => uploadImage(supabase, path, bytes, contentType),
      onProgress: (done) => {
        if (done % 250 === 0) console.log(`  ${done} / ${unique}`);
      },
    }),
  );
}

// Import-owned copies that may no longer be used, by URL.
const replacedImages = new Map<string, string>();
function noteReplacedImage(url: string | null | undefined) {
  const path = url == null ? undefined : importedImagePath(url, publicRoot);
  if (url != null && path !== undefined) replacedImages.set(url, path);
}

console.log(`Writing ${plan.writes.length} keysets…`);
for (const [index, write] of plan.writes.entries()) {
  const existing = current.keysets.get(write.keysetId);
  const existingImages: Record<ImageColumn, string | undefined> = {
    thumbnail: existing?.thumbnail,
    square_thumbnail: existing?.square_thumbnail,
    sales_graph: write.salesImage?.url,
  };
  for (const [column, columnCopies] of copies) {
    const copy = columnCopies.get(write.keysetId);
    if (copy?.success) {
      write.columns[column] = copy.url;
      if (column === "thumbnail") write.seedColor ??= copy.seed;
    } else if (copy && write.columns[column] !== write.imageSources[column]) {
      console.warn(
        `Kept the stored ${column} of ${write.keysetId}, which could not be copied again: ${copy.reason}`,
      );
    } else if (copy) {
      let used = "still uses its legacy URL";
      if (column === "square_thumbnail") {
        // `copies` holds thumbnails first, so this is the stored copy unless that failed too.
        write.columns.square_thumbnail = write.columns.thumbnail;
        used = "uses its 16:9 thumbnail instead";
      }
      const issues = plan.issues.get(write.keysetId) ?? [];
      issues.push({
        reason: imageLabels[column].unavailable,
        details: `The legacy ${imageLabels[column].singular} could not be copied, so the keyset ${used}: ${copy.reason}.`,
      });
      plan.issues.set(write.keysetId, issues);
    }
  }
  try {
    await writeKeyset(db, write);
    for (const column of unsafeKeys(imageColumns)) {
      if (existingImages[column] !== write.columns[column])
        noteReplacedImage(existingImages[column]);
    }
  } catch (error) {
    report.keysets.failed.push({
      legacyId: write.keysetId,
      reason: error instanceof Error ? error.message : String(error),
    });
    if (write.isNew) plan.issues.delete(write.keysetId);
    for (const column of unsafeKeys(imageColumns)) {
      if (existingImages[column] !== write.columns[column])
        noteReplacedImage(write.columns[column]);
    }
  }
  if ((index + 1) % 250 === 0) console.log(`  ${index + 1} / ${plan.writes.length}`);
}

const failedIds = new Set(report.keysets.failed.map((failure) => failure.legacyId));
for (const keysetId of deletions) {
  const keyset = current.keysets.get(keysetId);
  if (!keyset) continue;
  noteReplacedImage(keyset.thumbnail);
  noteReplacedImage(keyset.square_thumbnail);
  for (const image of keyset.sales_images) noteReplacedImage(image.url);
}
await deleteKeysets(supabase, deletions);
// A failed write leaves its keyset on its old profile, which is then kept.
report.deletedProfiles = await deleteEmptyProfiles(db, emptiedProfiles);
// A failed write leaves its listings with the regional vendor, which is then kept.
report.deletedVendors = await deleteUnusedVendors(db, [...transformed.regionalVendors.keys()]);
console.log(`Deleted ${report.deletedVendors.length} merged regional vendors.`);
const removedImages = await removeUnusedImages({ supabase, db, paths: replacedImages });
console.log(`Removed ${removedImages} unused image copies.`);

// The run's reads may have used most of `signal` by now.
const issuesSignal = AbortSignal.timeout(5 * 60_000);
// A failed write may leave a keyset as it was, so its issues are kept.
const keysetIssues = await syncIssues(supabase, {
  subject: "keyset_id",
  issues: plan.issues,
  checked: new Set(
    transformed.keysets.map((keyset) => keyset.id).filter((id) => !failedIds.has(id)),
  ),
  signal: issuesSignal,
});
const designerIssues = await syncIssues(supabase, {
  subject: "designer_name",
  issues: variantIssues(transformed.designers),
  signal: issuesSignal,
});
const vendorIssues = await syncIssues(supabase, {
  subject: "vendor_name",
  issues: variantIssues(transformed.vendors),
  signal: issuesSignal,
});
console.log(
  `Review issues: ${keysetIssues.raised + designerIssues.raised + vendorIssues.raised} raised, ${keysetIssues.deleted + designerIssues.deleted + vendorIssues.deleted} fixed and deleted.`,
);
report.issues = Object.fromEntries(plan.issues);

const savedSets = planSavedSets({
  savedSets: legacy.savedSets,
  importedIds: await readImportedIds(db),
  accountEmails: current.accountEmails,
});
report.savedSets = savedSetCounts(savedSets);
await replaceHeldSavedSets(db, savedSets.rows);

printSummary();
await writeReport();
