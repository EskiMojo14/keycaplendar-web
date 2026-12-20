/** Reads hex approximations from the pages `build-lookup.ts` downloads. */

const pantoneEntry = /PANTONE ([^<]+?)(?:<\/a>)?<\/b><br>HEX: ([0-9A-F]{6})\b/gi;
const ralClassicEntry = /data-c="(\d{4})" data-h="#([0-9A-F]{6})"/gi;
const ralDesignCode = /^RAL (\d{3} \d{2} \d{2})$/;
const hexDigits = /^[0-9A-F]{6}$/i;
const gmkEntry =
  /<td[^>]*>\s*([A-Z0-9]+)\s*(?:<td[^>]*>\s*\d{1,3}\s*){3}<td[^>]*>\s*#([0-9A-F]{6})\b/gi;
// A code may be followed by a remark, such as `YCA (glow)` or `RR<br />(No longer active)`.
const signaturePlasticsEntry =
  /<th[^>]*>\s*<b>\s*([A-Z0-9]+)\b(?:[^<]|<br\s*\/?>)*<\/b>\s*<th[^>]*>[^<]*<th[^>]*>\s*#([0-9A-F]{6})\b/gi;

function toHex(value: string) {
  return `#${value.toLowerCase()}`;
}

/** Pantone codes such as `100 C` from Columbia Omni's graphics chart. */
export function readPantoneChart(html: string) {
  const colours = new Map<string, string>();
  for (const [, code, hex] of html.matchAll(pantoneEntry)) {
    colours.set(code!.trim().replace(/\s+/g, " "), toHex(hex!));
  }
  return colours;
}

/** RAL Classic codes such as `1000` from ral-color.com's chart. */
export function readRalClassicChart(html: string) {
  const colours = new Map<string, string>();
  for (const [, code, hex] of html.matchAll(ralClassicEntry)) {
    colours.set(code!, toHex(hex!));
  }
  return colours;
}

/** RAL Design codes such as `010 40 53` from ColorID's colour book. */
export function readRalDesignBook(book: unknown) {
  if (!Array.isArray(book)) throw new Error("The RAL Design book is not a list.");
  const colours = new Map<string, string>();
  for (const entry of book) {
    if (!Array.isArray(entry)) continue;
    const [, name, , hex] = entry;
    const code = typeof name === "string" ? ralDesignCode.exec(name)?.[1] : undefined;
    if (code && typeof hex === "string" && hexDigits.test(hex)) {
      colours.set(code, toHex(hex));
    }
  }
  return colours;
}

/** GMK codes such as `WS1` from Matrix Zou's GMK colour chart. */
export function readGmkChart(html: string) {
  const colours = new Map<string, string>();
  for (const [, code, hex] of html.matchAll(gmkEntry))
    colours.set(code!.toUpperCase(), toHex(hex!));
  return colours;
}

/** Signature Plastics ABS codes such as `BBJ` from Matrix Zou's SP ABS colour chart. */
export function readSignaturePlasticsAbsChart(html: string) {
  const colours = new Map<string, string>();
  for (const [, code, hex] of html.matchAll(signaturePlasticsEntry)) {
    colours.set(code!.toUpperCase(), toHex(hex!));
  }
  return colours;
}
