import * as fs from "node:fs/promises";
import * as util from "node:util";

import { promiseAllKeyed } from "#/utils";

import { createSecretClient, readSupabaseTarget } from "../supabase-target";
import { type ColourHexLookup, defaultLookupPath, uploadColourHexLookup } from "./lookup";
import manufacturerColours from "./manufacturer-colours.json" with { type: "json" };
import {
  readGmkChart,
  readPantoneChart,
  readRalClassicChart,
  readRalDesignBook,
  readSignaturePlasticsAbsChart,
} from "./sources";

const usage = `Usage: vpx ./scripts/colour-hex/build-lookup.ts [--output <file>] [--upload [--remote]]

Downloads GMK ABS, Signature Plastics ABS, Pantone, RAL Classic and RAL Design
hex approximations from third-party charts, adds the GMK and Signature Plastics
colours in manufacturer-colours.json, which take precedence over the charts, and
writes a local lookup file (${defaultLookupPath} by default). Do not commit or
publish it. --upload also stores it in the private colour-hex bucket of local
Supabase, or with --remote of the project named by SUPABASE_URL,
SUPABASE_SECRET_KEY and DATABASE_URL, asked for when unset, for imports that run
without the file.`;

const { values: options } = util.parseArgs({
  options: {
    output: { type: "string", default: defaultLookupPath },
    upload: { type: "boolean", default: false },
    remote: { type: "boolean", default: false },
    help: { type: "boolean", default: false },
  },
  strict: true,
});

if (options.help) {
  console.log(usage);
  process.exit(0);
}

async function download(url: string) {
  const response = await fetch(url, { signal: AbortSignal.timeout(60_000) });
  if (!response.ok) throw new Error(`${url} responded ${response.status}.`);
  return response;
}

const sources = await promiseAllKeyed({
  "GMK ABS": download("https://matrixzj.github.io/docs/gmk-keycaps/ColorCodes/").then(
    async (response) => readGmkChart(await response.text()),
  ),
  "Signature Plastics ABS": download("https://matrixzj.github.io/docs/sa-keycaps/ColorCodes/").then(
    async (response) => readSignaturePlasticsAbsChart(await response.text()),
  ),
  Pantone: download(
    "https://columbiaomnistudio.com/pages/pantone-graphics-colors-hex-rgb-cmyk-chart",
  ).then(async (response) => readPantoneChart(await response.text())),
  "RAL Classic": download("https://www.ral-color.com/").then(async (response) =>
    readRalClassicChart(await response.text()),
  ),
  "RAL Design": download("https://colorid.org/data/books/ral-design.json").then(async (response) =>
    readRalDesignBook(await response.json()),
  ),
});

const lookup: ColourHexLookup = { ...manufacturerColours };
for (const [system, colours] of Object.entries(sources)) {
  if (!colours.size)
    throw new Error(`No ${system} colours were read; the source may have changed.`);
  lookup[system] = { ...Object.fromEntries(colours), ...lookup[system] };
}
for (const [system, colours] of Object.entries(lookup)) {
  console.log(`${system}: ${Object.keys(colours).length} colours`);
}

await fs.writeFile(options.output, `${JSON.stringify(lookup, null, 2)}\n`);
console.log(`Wrote ${options.output}.`);

if (options.upload) {
  const target = await readSupabaseTarget(options.remote);
  await uploadColourHexLookup(createSecretClient(target), lookup);
  console.log(`Uploaded the lookup to ${options.remote ? target.url : "local Supabase"}.`);
}
