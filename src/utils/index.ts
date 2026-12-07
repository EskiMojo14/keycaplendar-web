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
