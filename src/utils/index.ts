import dedent from "dedent";
import type { Dedent, DedentOptions } from "dedent";

export function assert(condition: unknown, message?: string): asserts condition {
  if (!condition) {
    throw new Error(message ?? "Assertion failed");
  }
}

export const unsafeKeys: <T extends Record<PropertyKey, unknown>>(obj: T) => Array<keyof T> =
  Object.keys;

export const wait = (duration: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, duration));

const countryCodePattern = /^[A-Za-z]{2}$/;

export function hasCountryCodeFormat(value: string) {
  return countryCodePattern.test(value);
}

export function countryCodeToFlag(countryCode: string) {
  if (!hasCountryCodeFormat(countryCode)) {
    throw new RangeError("Country code must contain two ASCII letters");
  }
  const letters = countryCode.toUpperCase();
  return String.fromCodePoint(
    letters.charCodeAt(0) - 65 + 0x1f1e6,
    letters.charCodeAt(1) - 65 + 0x1f1e6,
  );
}

export const uniqBy = <T>(array: ReadonlyArray<T>, derive: (item: T) => unknown) => {
  const seen = new Set();
  return array.filter((item) => {
    const key = derive(item);
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
};

type AwaitedProperties<T> = {
  [Key in keyof T]: Awaited<T[Key]>;
};

export async function promiseAllKeyed<T extends Record<PropertyKey, unknown>>(
  keyed: T,
): Promise<AwaitedProperties<T>> {
  const keys = Reflect.ownKeys(keyed).filter((key) =>
    Object.prototype.propertyIsEnumerable.call(keyed, key),
  );
  const pendingEntries = keys.map(async (key) => [key, await keyed[key]] as const);
  const entries = await Promise.all(pendingEntries);
  const result: Record<PropertyKey, unknown> = Object.fromEntries(entries);

  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return result as AwaitedProperties<T>;
}

type CodeLanguage = "css" | "esquery" | "html" | "js" | "regex" | "ts" | "tsx";
type CodeTag = (strings: TemplateStringsArray, ...values: Array<unknown>) => string;

interface Code extends Record<CodeLanguage, CodeTag> {
  withOptions(options?: DedentOptions): Code;
}

function createCode(tag: Dedent): Code {
  return {
    css: tag,
    esquery: tag,
    html: tag,
    js: tag,
    regex: tag,
    ts: tag,
    tsx: tag,
    withOptions(options = {}) {
      const configuredTag = tag.withOptions(options);
      return createCode(configuredTag);
    },
  };
}

const dedentCode = dedent.withOptions({ alignValues: true, escapeSpecialCharacters: false });

/**
 * Dedents code snippets, preserving relative indentation and raw backslashes.
 * Language tags enable IDE syntax highlighting and autocompletion.
 * @example
 * const source = code.ts`const foo = "bar"`;
 * const styles = code.css`body { color: red; }`;
 */
export const code = createCode(dedentCode);

const pluralRules = new Intl.PluralRules("en-GB");

type PluralizeTuple = [count: number, one: string, other?: string];

/*
 * Pluralises template strings based on the count.
 * Supports singular and plural forms using the `PluralizeTuple`.
 *
 * If "other" is not provided, it defaults to the singular form with an "s" appended.
 *
 * @example
 * pluralise`1 ${[1, "keyset"]}` // "1 keyset"
 * pluralise`2 ${[2, "keyset"]}` // "2 keysets"
 * pluralise`2 ${[2, "goose", "geese"]}` // "2 geese"
 */
export function pluralise(
  strings: TemplateStringsArray,
  ...values: Array<string | number | PluralizeTuple>
) {
  const result = strings.reduce((acc, str, i) => {
    const value = values[i];
    if (typeof value === "object") {
      const [count, one, other = one + "s"] = value;
      const pluralForm = pluralRules.select(count) === "one" ? one : other;
      return acc + str + pluralForm;
    }
    return acc + str + (value ?? "");
  }, "");
  return result;
}
