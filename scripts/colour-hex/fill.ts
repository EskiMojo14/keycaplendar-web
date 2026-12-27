import * as util from "node:util";

import { connectDatabase } from "#e2e/fixtures/database";

import { createSecretClient, readSupabaseTarget } from "../supabase-target";
import {
  defaultLookupPath,
  downloadColourHexLookup,
  fillMissingHex,
  readColourHexLookup,
} from "./lookup";

const usage = `Usage: vpx ./scripts/colour-hex/fill.ts [--apply] [--remote] [--lookup <file> | --stored]

Gives catalogue colours without a hex the value from a lookup file
(${defaultLookupPath} by default), or with --stored the lookup uploaded to the
target, keeping hex values already set. Values in manufacturer-colours.json are
made copyable. Without --apply, reports what would change. Targets local Supabase unless --remote is given, which reads
SUPABASE_URL, SUPABASE_SECRET_KEY and DATABASE_URL, or asks for them when unset.`;

const { values: options } = util.parseArgs({
  options: {
    apply: { type: "boolean", default: false },
    remote: { type: "boolean", default: false },
    lookup: { type: "string", default: defaultLookupPath },
    stored: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
  strict: true,
});

if (options.help) {
  console.log(usage);
  process.exit(0);
}

const target = await readSupabaseTarget(options.remote);
const lookup = options.stored
  ? await downloadColourHexLookup(createSecretClient(target))
  : await readColourHexLookup(options.lookup);
if (!lookup) throw new Error("No colour hex lookup is stored. Upload one with build-lookup.ts.");
await using db = await connectDatabase(target.databaseUrl);
const { found, missing } = await fillMissingHex(db, { lookup, apply: options.apply });

console.log(`${options.apply ? "Filled" : "Would fill"} ${found.length} colours.`);
for (const colour of found) console.log(`  ${colour.system_name} ${colour.code}: ${colour.hex}`);
if (missing.length) {
  console.log(`Not in the lookup (${missing.length}):`);
  for (const colour of missing) console.log(`  ${colour.system_name} ${colour.code}`);
}
