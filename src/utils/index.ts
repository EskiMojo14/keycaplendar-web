export function assert(condition: unknown, message?: string): asserts condition {
  if (!condition) {
    throw new Error(message ?? "Assertion failed");
  }
}

export const wait = (duration: number) =>
  new Promise<void>((resolve) => setTimeout(resolve, duration));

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
