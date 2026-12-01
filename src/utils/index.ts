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

  // Each enumerable own key retains its corresponding awaited value.
  // oxlint-disable-next-line typescript/no-unsafe-type-assertion
  return result as AwaitedProperties<T>;
}

type CodeLanguage = "css" | "esquery" | "js" | "regex" | "ts" | "tsx";

/**
 * A utility object for generating code strings, particularly for regular expressions.
 * Accessing a supported language key on this object returns `String.raw`.
 * The main benefit is IDEs will use the key to achieve syntax highlighting and autocompletion for the code strings.
 * @example
 * const code = code.ts`const foo = "bar"`;
 * const styles = code.css`body { color: red; }`;
 */
// oxlint-disable-next-line typescript/no-unsafe-type-assertion
export const code = new Proxy({} as Record<CodeLanguage, typeof String.raw>, {
  get() {
    return String.raw;
  },
});
