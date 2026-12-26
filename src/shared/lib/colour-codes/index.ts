/**
 * The standard form of each known colour system's codes, so that variants an
 * editor or a legacy note might write, such as `pms 100c` and `100 C`, are
 * stored as one colour. Systems are matched by name; codes in other systems
 * only have their whitespace tidied.
 */

const whitespace = /\s+/g;

interface ColourCodeFormat {
  /** A typical code, for help text and error messages. */
  example: string;
  /** The code in its standard form, or `undefined` when it is not a valid code. */
  normalize: (code: string) => string | undefined;
}

/** Removes a leading prefix such as `PMS` or `RAL`, unless nothing follows it. */
function withoutPrefix(code: string, prefix: RegExp) {
  return code.replace(prefix, "") || code;
}

const pantonePrefix = /^(?:(?:PMS|Pantone)\s*)?(?:PQ-?)?/i;
/**
 * A name and a suffix such as `C` or `TCX`, right after a digit, as in `100C`,
 * or after a space, as in `Process Blue C`.
 */
const pantoneCode =
  /^(.*\d) ?(XGC|TCX|TPX|TPG|TN|CP|UP|C|U)$|^(.+) (XGC|TCX|TPX|TPG|TN|CP|UP|C|U)$/i;
const hasDigit = /\d/;
/**
 * The names a Pantone code can have before its suffix: a number such as `100`
 * or `10393`, a textile number such as `19-4052`, a Pantone Plus number such as
 * `P 100-1`, or words with an optional number, such as `Cool Gray 11`. Anything
 * else, such as `6` or `alphas PQ-9064`, is not a code.
 */
const pantoneNames = [
  /^\d{3,5}$/,
  /^\d{2}-\d{4}$/,
  /^P ?\d{1,3}-\d{1,2}$/i,
  /^[a-z]+(?: [a-z]+)*(?: \d{1,4})?$/i,
];
const pantonePlus = /^P ?(?=\d)/i;

/**
 * `cool grey 11` becomes `Cool Gray 11`, as Pantone spells it, and `p100-1`
 * becomes `P 100-1`; numbers such as `19-4052` keep their form.
 */
function pantoneName(name: string) {
  return name
    .replace(pantonePlus, "P ")
    .split(" ")
    .map((word) =>
      hasDigit.test(word)
        ? word.toUpperCase()
        : word.charAt(0).toUpperCase() + word.slice(1).toLowerCase(),
    )
    .join(" ")
    .replace(/\bGrey\b/g, "Gray");
}

const ralPrefix = /^RAL\s*/i;
const ralClassicCode = /^\d{4}$/;
const ralDesignCode = /^(\d{3})[\s.]*(\d{2})[\s.]*(\d{2})$/;

const manufacturerCode = /^[A-Z0-9]{1,4}$/;
const gmkPrefix = /^GMK\s+/i;
const signaturePlasticsPrefix = /^(?:SP|Signature Plastics)\s+/i;

/**
 * Manufacturer codes of one to four letters or digits, such as `WS1`, without
 * a leading system name. Codes with spaces, such as `CR N9`, are rejected, as
 * they are usually two codes.
 */
function manufacturerFormat(example: string, prefix: RegExp): ColourCodeFormat {
  return {
    example,
    normalize: (code) => {
      const normalized = withoutPrefix(code, prefix).toUpperCase();
      return manufacturerCode.test(normalized) ? normalized : undefined;
    },
  };
}

const formats: Record<string, ColourCodeFormat> = {
  "GMK ABS": manufacturerFormat("WS1", gmkPrefix),
  "GMK PBT": manufacturerFormat("XW1", gmkPrefix),
  "Signature Plastics ABS": manufacturerFormat("BFK", signaturePlasticsPrefix),
  "Signature Plastics PBT": manufacturerFormat("WAN", signaturePlasticsPrefix),
  Pantone: {
    example: "100 C",
    normalize: (code) => {
      const match = pantoneCode.exec(withoutPrefix(code, pantonePrefix));
      if (!match) return undefined;
      const name = match[1] ?? match[3]!;
      const suffix = match[2] ?? match[4]!;
      if (!pantoneNames.some((pattern) => pattern.test(name))) return undefined;
      return `${pantoneName(name)} ${suffix.toUpperCase()}`;
    },
  },
  "RAL Classic": {
    example: "8019",
    normalize: (code) => {
      const digits = withoutPrefix(code, ralPrefix);
      return ralClassicCode.test(digits) ? digits : undefined;
    },
  },
  "RAL Design": {
    example: "010 80 20",
    normalize: (code) => ralDesignCode.exec(withoutPrefix(code, ralPrefix))?.slice(1).join(" "),
  },
};

/** A typical code of a known colour system, or `undefined` for other systems. */
export function colourCodeExample(systemName: string) {
  return Object.hasOwn(formats, systemName) ? formats[systemName]!.example : undefined;
}

export type NormalizedColourCode =
  | { success: true; code: string }
  | {
      success: false;
      /** A typical code of the system, to show the editor what to enter instead. */
      example: string;
    };

/**
 * A colour code in its system's standard form: `pms 100c` becomes Pantone
 * `100 C`, and `RAL 8019` becomes RAL Classic `8019`. It fails when a known
 * system's code does not follow its format, such as a Pantone code without its
 * `C` or `U` suffix. Codes of other systems have surrounding whitespace removed
 * and inner whitespace collapsed.
 */
export function normalizeColourCode({
  system_name,
  code,
}: {
  system_name: string;
  code: string;
}): NormalizedColourCode {
  const tidied = code.trim().replace(whitespace, " ");
  if (!Object.hasOwn(formats, system_name)) return { success: true, code: tidied };
  const format = formats[system_name]!;
  const normalized = tidied && format.normalize(tidied);
  return normalized
    ? { success: true, code: normalized }
    : { success: false, example: format.example };
}
