import * as fs from "node:fs/promises";
import * as util from "node:util";

import { promiseAllKeyed } from "#/utils";

import { type ColourHexLookup, defaultLookupPath } from "./lookup";
import { readPantoneChart, readRalClassicChart, readRalDesignBook } from "./sources";

const usage = `Usage: vpx ./scripts/colour-hex/build-lookup.ts [--output <file>]

Downloads Pantone, RAL Classic and RAL Design hex approximations from third-party
charts into a local lookup file (${defaultLookupPath} by default). The file is
for filling hex values locally; do not commit or publish it.`;

const { values: options } = util.parseArgs({
  options: {
    output: { type: "string", default: defaultLookupPath },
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

const lookup: ColourHexLookup = {};
for (const [system, colours] of Object.entries(sources)) {
  if (!colours.size)
    throw new Error(`No ${system} colours were read; the source may have changed.`);
  lookup[system] = Object.fromEntries(colours);
  console.log(`${system}: ${colours.size} colours`);
}

await fs.writeFile(options.output, `${JSON.stringify(lookup, null, 2)}\n`);
console.log(`Wrote ${options.output}.`);
