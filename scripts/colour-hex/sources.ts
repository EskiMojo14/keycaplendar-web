/** Reads hex approximations from the pages `build-lookup.ts` downloads. */

const pantoneEntry = /PANTONE ([^<]+?)(?:<\/a>)?<\/b><br>HEX: ([0-9A-F]{6})\b/gi;
const ralClassicEntry = /data-c="(\d{4})" data-h="#([0-9A-F]{6})"/gi;
const ralDesignCode = /^RAL (\d{3} \d{2} \d{2})$/;
const hexDigits = /^[0-9A-F]{6}$/i;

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
