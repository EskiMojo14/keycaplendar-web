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

/**
 * Colour systems by how notes name them, with each system's code format. Notes
 * for sets in Signature Plastics' SA profile also call its colours `SA colors`.
 */
const colourSystems: Array<ColourSystem> = [
  {
    names: /^gmk$/i,
    resolve: resolveGmkCode,
  },
  {
    names: /^(sp|sa|signature plastics)$/i,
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
): Array<KeysetColour> | undefined {
  const items = readColourItems(line, defaultSystem);
  if (!items?.length) return undefined;

  const colours: Array<KeysetColour> = [];
  for (const { system, code } of items) {
    const resolved = system.resolve(code);
    if (!resolved || !catalogue.has(resolved.system)) return undefined;
    colours.push({ system_name: resolved.system, color_code: resolved.code });
  }
  return colours;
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

/** The colours of a line that mixes codes with descriptions. */
interface DescribedColours {
  colours: Array<KeysetColour>;
  /** Text that looks like a colour but has no code that can be assigned. */
  unread: Array<string>;
}

const colourWord = /\bcolou?rs?\b/i;
/** Pantone and RAL codes are recognisable without a label. */
const namedCode = /\b(?:pantones?|rals?)\s+(?:PQ-?)?\d/i;
const currencyAmount = /[$€£¥]\s*\d/;
/** Wording that relates a set to a colour without saying that it uses it, or says that it does not. */
const approximateWording =
  /\b(?:match\w*|similar|close|between|original|or|not|without|instead|\w+n['’]t)\b/i;
/** Comparisons with colours the set does not use, such as `(darker than DY)`. */
const comparison = /\b(?:aka|than)\s[^,;)]*/gi;

const nameToken = /(?:signature plastics|sp|sa|gmk|pantones?|rals?)(?:['’]s?)?(?![\p{L}\p{N}])/iuy;
const pantoneTokens = [
  /(?:PQ-?)?(?:\d{2}-\d{4}|\d{3,5}) ?(?:XGC|TCX|TPX|TPG|TN|CP|UP|C|U)(?![\p{L}\p{N}])/iuy,
  /P ?\d{1,3}-\d{1,2} ?(?:C|U)(?![\p{L}\p{N}])/iuy,
  /(?:cool|warm) gr[ae]y \d{1,2} ?(?:CP|UP|C|U)(?![\p{L}\p{N}])/iuy,
  /(?:[A-Z][a-z]+ ){1,3}(?:C|U)(?![\p{L}\p{N}])/uy,
];
/** A Pantone colour without a usable code, such as `4545` or `Rhodamine Red`. */
const incompletePantone = /(?:PQ-?)?\d[\d-]*\p{L}*|PQ-?\p{L}+/iuy;
const pantoneNameOnly = /[A-Z][a-z]+(?: [A-Z][a-z]+)*/y;
const ralToken = /(?:\d{3} \d{2} \d{2}|\d{4})(?!\d)(?:-P\b)?/y;
/** The suffix of RAL's plastic sample of a colour. */
const plasticSample = /-P$/;
const manufacturerToken = /[A-Z0-9]{2,4}(?![\p{L}\p{N}])/uy;
const uncodedColour = /(?:custom|metallic)(?![\p{L}\p{N}])|#[0-9a-f]{6}\b/iuy;
/** Capitals that are not codes: materials, revisions and sculpt rows. */
const notCode = /^(?:ABS|PBT|R\d)$/;
const word = /[\p{L}\p{N}]+(?:['’!]\p{L}+)*|[^\p{L}\p{N}]/uy;

function matchesAt(pattern: RegExp, text: string, position: number) {
  pattern.lastIndex = position;
  return pattern.test(text);
}

/**
 * Reads the codes in text that also describes them, such as
 * `alphas U9(N7), RAL 9016 Traffic White`. A system carries on to the codes
 * after it. Unlike a plain list, unfamiliar words are expected here, so other
 * systems' codes count only when the catalogue lists them; Pantone's are
 * recognisable by their suffix.
 */
function readDescribedCodes(
  text: string,
  catalogue: ReadonlyMap<string, ReadonlySet<string>>,
  defaultSystem: ColourSystem | undefined,
): DescribedColours & { system: ColourSystem | undefined } {
  const pantone = findColourSystem("Pantone")!;
  const ral = findColourSystem("RAL")!;
  const colours: Array<KeysetColour> = [];
  const unread: Array<string> = [];
  let system = defaultSystem;
  let position = 0;

  function take(pattern: RegExp) {
    pattern.lastIndex = position;
    const match = pattern.exec(text)?.[0];
    if (match !== undefined) position += match.length;
    return match;
  }
  function addCode(code: string, { known }: { known: boolean }) {
    const resolved = system?.resolve(code);
    const codes = resolved && catalogue.get(resolved.system);
    if (resolved && codes && (!known || codes.has(resolved.code)))
      colours.push({ system_name: resolved.system, color_code: resolved.code });
    else unread.push(code);
  }

  function takePantoneCode() {
    for (const token of pantoneTokens) {
      const code = take(token);
      if (code !== undefined) return code;
    }
    return undefined;
  }

  while (position < text.length) {
    const name = take(nameToken);
    if (name !== undefined) {
      system = findColourSystem(name);
      take(/\s+/y);
      // `Pantone's Rhodamine Red` names a colour, but lacks the suffix of a code.
      if (system !== pantone || pantoneTokens.some((token) => matchesAt(token, text, position)))
        continue;
      const nameOnly = take(pantoneNameOnly);
      if (nameOnly !== undefined) unread.push(nameOnly);
      continue;
    }

    const uncoded = take(uncodedColour);
    if (uncoded !== undefined) {
      unread.push(uncoded);
      continue;
    }

    if (system === pantone) {
      const code = takePantoneCode();
      if (code !== undefined) {
        addCode(code, { known: false });
        continue;
      }
      const incomplete = take(incompletePantone);
      if (incomplete !== undefined) {
        unread.push(incomplete);
        continue;
      }
    }
    if (system === ral) {
      const code = take(ralToken);
      if (code !== undefined) {
        addCode(code.replace(plasticSample, ""), { known: true });
        continue;
      }
    }
    if (system) {
      const code = take(manufacturerToken);
      if (code !== undefined) {
        if (!notCode.test(code)) addCode(code, { known: true });
        continue;
      }
    }
    take(word);
  }
  return { colours, unread, system };
}

export interface DescribedColourStatement extends DescribedColours {
  /** Whether the note only relates the set to these colours, so none should be assigned. */
  approximate: boolean;
}

const labelledColours = /^(?<label>[^:]*\bcolou?rs?\b[^:]*):\s*(?<text>.*)$/i;
/** Capitals or a number alone, such as `GB` or `2021`, are as likely to be prose as a colour. */
const ambiguousText = /^(?:[A-Z]+|\d+)$/;
const labelledItem = /^(?<label>.*?)\s*(?::|=|–)\s+(?<text>.*)$/;

/**
 * Reads colours from note lines that `parseColourStatement` cannot: codes mixed
 * with descriptions, Pantone and RAL codes without a label, and lists under a
 * heading such as `RAL Colors:`. Returns each statement by the index of its
 * first line; a heading's statement covers the lines of its list.
 */
export function readDescribedColours({
  lines,
  catalogue,
  defaultSystem,
  namesKeyset,
}: {
  lines: ReadonlyArray<string>;
  catalogue: ReadonlyMap<string, ReadonlySet<string>>;
  defaultSystem: ColourSystem | undefined;
  /** Whether a list item's label names the keyset, in a note shared by several. */
  namesKeyset: (label: string) => boolean;
}): Map<number, DescribedColourStatement> {
  function read(text: string, system: ColourSystem | undefined) {
    return readDescribedCodes(text.replace(comparison, ""), catalogue, system);
  }

  /** The list's items for the keyset, and the index of the line after the list. */
  function readList(start: number, system: ColourSystem | undefined) {
    let end = start;
    const items: Array<DescribedColours & { line: string; label: string }> = [];
    for (const line of lines.slice(start)) {
      if (!line || currencyAmount.test(line) || colourWord.test(line)) break;
      const { label = "", text = line } = labelledItem.exec(line)?.groups ?? {};
      const { colours, unread } = read(text, system);
      if (!colours.length && unread.every((entry) => ambiguousText.test(entry))) break;
      items.push({ line, label, colours, unread });
      end++;
    }
    const own = items.filter((item) => item.label && namesKeyset(item.label));
    return { items: own.length ? own : items, end };
  }

  const statements = new Map<number, DescribedColourStatement>();
  let listEnd = 0;
  for (const [index, line] of lines.entries()) {
    // A list's lines were read with its heading, and may belong to other sets.
    if (index < listEnd || currencyAmount.test(line)) continue;
    const labelled = labelledColours.exec(line)?.groups;
    if (labelled) {
      // Only the system matters in a label such as `Colors same as Dolch R5:`.
      const { system } = read(labelled.label!, defaultSystem);
      const { colours, unread } = read(labelled.text!, system);
      const { items, end } =
        colours.length || unread.length
          ? { items: [], end: index + 1 }
          : readList(index + 1, system);
      listEnd = end;
      statements.set(index, {
        colours: [...colours, ...items.flatMap((item) => item.colours)],
        unread: [...unread, ...items.flatMap((item) => item.unread)],
        approximate: [line, ...items.map((item) => item.line)].some((text) =>
          approximateWording.test(text),
        ),
      });
    } else if (colourWord.test(line) || namedCode.test(line)) {
      const { colours, unread } = read(line, colourWord.test(line) ? defaultSystem : undefined);
      statements.set(index, { colours, unread, approximate: approximateWording.test(line) });
    }
  }
  return statements;
}
