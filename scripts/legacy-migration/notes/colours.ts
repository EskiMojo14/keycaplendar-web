import { normalizeColourCode } from "#/shared/lib/colour-codes";

import manufacturerColours from "../../colour-hex/manufacturer-colours.json" with { type: "json" };

/** The code in the named system's standard form, if it is one of its codes. */
function resolveCode(system_name: string, code: string) {
  const normalized = normalizeColourCode({ system_name, code });
  return normalized.success ? { system: system_name, code: normalized.code } : undefined;
}

/** GMK's PBT codes all start with X. */
const gmkPbtCode = /^X[A-Z0-9]{2,3}$/;

function resolveGmkCode(code: string) {
  const resolved = resolveCode("GMK ABS", code);
  return resolved && gmkPbtCode.test(resolved.code) ? resolveCode("GMK PBT", code) : resolved;
}

/** Signature Plastics' codes do not show their material, so only listed codes are PBT. */
function resolveSignaturePlasticsPbtCode(code: string) {
  const resolved = resolveCode("Signature Plastics PBT", code);
  return resolved && Object.hasOwn(manufacturerColours["Signature Plastics PBT"], resolved.code)
    ? resolved
    : undefined;
}

export interface ColourSystem {
  names: RegExp;
  resolve: (code: string) => { system: string; code: string } | undefined;
  /**
   * How to read codes that a set's material, rather than the note, places in
   * the system, for manufacturers whose codes do not show their material. A
   * material that is not listed has no codes.
   */
  resolveByMaterial?: Record<string, ColourSystem["resolve"]>;
}

function resolveSignaturePlasticsCode(code: string) {
  return resolveSignaturePlasticsPbtCode(code) ?? resolveCode("Signature Plastics ABS", code);
}

/** Colour systems by how notes name them, with each system's code format. */
const colourSystems: Array<ColourSystem> = [
  {
    names: /^gmk$/i,
    resolve: resolveGmkCode,
  },
  {
    names: /^(sp|signature plastics)$/i,
    resolve: resolveSignaturePlasticsCode,
    resolveByMaterial: {
      ABS: resolveSignaturePlasticsCode,
      PBT: resolveSignaturePlasticsPbtCode,
    },
  },
  {
    names: /^pantones?$/i,
    resolve: (code) => resolveCode("Pantone", code),
  },
  {
    names: /^rals?$/i,
    resolve: (code) => resolveCode("RAL Classic", code) ?? resolveCode("RAL Design", code),
  },
];

const colourLine = /^(.+?)\s+colou?rs?\s*:?\s+(.+?)\.?$/i;
const colourListLine = /^colou?rs?\s*:\s*(.+?)\.?$/i;
const possessive = /['’]s?$/i;
const whitespace = /\s+/;
const codeSeparator = /\s*(?:,\s*(?:&|and)?|&|\band\b|;)\s*/i;

export interface KeysetColour {
  system_name: string;
  color_code: string;
}

export interface ColourStatement {
  colours: Array<KeysetColour>;
  /** The colours whose codes are not in the catalogue yet. */
  unknown: Array<KeysetColour>;
}

function findColourSystem(name: string) {
  return colourSystems.find((system) => system.names.test(name.replace(possessive, "")));
}

/**
 * The colour system a manufacturer's codes belong to, for lists that give codes
 * without naming a system. None when the manufacturer has no system, or no
 * codes for the material. For a PBT set, only known PBT codes are read when the
 * manufacturer's codes do not show their material.
 */
export function manufacturerColourSystem({
  manufacturer,
  material,
}: {
  manufacturer: string | null;
  material: string | null;
}): ColourSystem | undefined {
  const system = manufacturer === null ? undefined : findColourSystem(manufacturer);
  if (!system?.resolveByMaterial || material === null) return system;
  const resolve = Object.hasOwn(system.resolveByMaterial, material)
    ? system.resolveByMaterial[material]
    : undefined;
  return resolve && { ...system, resolve };
}

/**
 * Splits `GMK L9` or `Signature Plastics BBJ` into its system and code, trying
 * the longer system name first. Returns `undefined` when it names no system.
 */
function splitSystemPrefix(item: string): { system: ColourSystem; code: string } | undefined {
  const words = item.split(whitespace);
  for (const length of [2, 1]) {
    if (words.length <= length) continue;
    const system = findColourSystem(words.slice(0, length).join(" "));
    if (system) return { system, code: words.slice(length).join(" ") };
  }
  return undefined;
}

/**
 * The codes of a colour line with the system each belongs to: one system
 * before `colors`, or a plain `Colors:` list where a system before a code
 * carries on to the codes after it. Codes before any system in a list belong
 * to `defaultSystem`, the keyset manufacturer's system.
 */
function readColourItems(line: string, defaultSystem: ColourSystem | undefined) {
  const items: Array<{ system: ColourSystem; code: string }> = [];
  const single = colourLine.exec(line);
  const singleSystem = single && findColourSystem(single[1]!.trim());
  if (singleSystem) {
    for (const code of single[2]!.split(codeSeparator).filter(Boolean)) {
      items.push({ system: singleSystem, code: code.trim() });
    }
    return items;
  }

  const list = colourListLine.exec(line);
  if (!list) return undefined;
  let system = defaultSystem;
  for (const item of list[1]!.split(codeSeparator).filter(Boolean)) {
    const prefixed = splitSystemPrefix(item.trim());
    if (prefixed) system = prefixed.system;
    if (!system) return undefined;
    items.push({ system, code: prefixed?.code ?? item.trim() });
  }
  return items;
}

/**
 * Reads `GMK colors: WS1, CR` and similar lines naming one colour system, and
 * `Colors: GMK L9, RAL 8019` lists naming a system before their codes, or
 * starting with codes in `defaultSystem`.
 * Returns `undefined` for lines it does not understand, including codes that do
 * not fit their system's format.
 */
export function parseColourStatement(
  line: string,
  catalogue: ReadonlyMap<string, ReadonlySet<string>>,
  defaultSystem?: ColourSystem,
): ColourStatement | undefined {
  const items = readColourItems(line, defaultSystem);
  if (!items?.length) return undefined;

  const colours: Array<KeysetColour> = [];
  for (const { system, code } of items) {
    const resolved = system.resolve(code);
    if (!resolved || !catalogue.has(resolved.system)) return undefined;
    colours.push({ system_name: resolved.system, color_code: resolved.code });
  }

  const unknown = colours.filter(
    (colour) => !catalogue.get(colour.system_name)?.has(colour.color_code),
  );
  return { colours, unknown };
}

/** `Colors`, or a colour system's name and `colors`, starting a line. */
const colourLabel = /^(?:(.+?)\s+)?colou?rs?(?:\s*:|\s|$)/i;

/**
 * Whether a line is labelled as giving colours, such as `Colors: …`,
 * `GMK colors: …` or a `Pantone colors:` heading, whether or not
 * `parseColourStatement` can read it.
 */
export function namesColours(line: string) {
  const label = colourLabel.exec(line);
  return label !== null && (label[1] === undefined || findColourSystem(label[1]) !== undefined);
}
