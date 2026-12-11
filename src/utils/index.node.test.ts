import { afterEach, describe, expect, expectTypeOf, it, vi } from "vite-plus/test";

import {
  assert,
  code,
  countryCodeToFlag,
  pluralise,
  promiseAllKeyed,
  uniqBy,
  unsafeKeys,
  wait,
} from ".";

describe("countryCodeToFlag", () => {
  it("converts uppercase and lowercase country codes to flag emoji", () => {
    expect(countryCodeToFlag("GB")).toBe("🇬🇧");
    expect(countryCodeToFlag("us")).toBe("🇺🇸");
  });

  it("rejects inputs that are not two ASCII letters", () => {
    expect(() => countryCodeToFlag("G")).toThrow(RangeError);
    expect(() => countryCodeToFlag("GBR")).toThrow(RangeError);
    expect(() => countryCodeToFlag("é1")).toThrow(RangeError);
  });
});

describe("assert", () => {
  it("narrows type guards and throws with the expected message", () => {
    const value: unknown = "ready";
    assert(typeof value === "string");

    expect(value.toUpperCase()).toBe("READY");
    expect(() => assert(false, "A value is required")).toThrow("A value is required");
    expect(() => assert(false)).toThrow("Assertion failed");
  });
});

describe("unsafeKeys", () => {
  it("returns enumerable own string keys", () => {
    const symbol = Symbol("hidden key");
    const source = { visible: true, [symbol]: "symbol value" };
    Object.defineProperty(source, "hidden", { value: true });
    Object.setPrototypeOf(source, { inherited: true });

    const keys = unsafeKeys(source);

    expect(keys).toEqual(["visible"]);
    expectTypeOf(keys).toEqualTypeOf<Array<"visible" | typeof symbol>>();
  });
});

describe("wait", () => {
  afterEach(() => vi.useRealTimers());

  it("resolves only after the requested duration", async () => {
    vi.useFakeTimers();

    let resolved = false;
    const pending = wait(100).then(() => {
      resolved = true;
    });

    await vi.advanceTimersByTimeAsync(99);
    expect(resolved).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await pending;
    expect(resolved).toBe(true);
  });
});

describe("uniqBy", () => {
  it("keeps the first item for each derived key without changing the source", () => {
    const first = { id: "first", label: "kept" };
    const duplicate = { id: "first", label: "discarded" };
    const second = { id: "second", label: "also kept" };
    const items = [first, duplicate, second];

    expect(uniqBy(items, (item) => item.id)).toEqual([first, second]);
    expect(items).toEqual([first, duplicate, second]);
  });
});

describe("code", () => {
  it("preserves template escapes and interpolates values", () => {
    const source = code.regex`const pattern = /a\d+/${"literal"};`;

    expect(source).toBe(String.raw`const pattern = /a\d+/literal;`);
  });

  it("dedents snippets while preserving nested and interpolated formatting", () => {
    const declarations = code.css`
      color: red;
      background: blue;
    `;
    const source = code.css`
      .card {
        ${declarations}
      }
    `;

    expect(source).toBe(".card {\n  color: red;\n  background: blue;\n}");
  });

  it("preserves regular-expression escapes that dedent would otherwise unescape", () => {
    const pattern = code.regex`\bword\b\d+\n`;

    expect(pattern).toBe("\\bword\\b\\d+\\n");
  });

  it("configures snippets without changing the default tags or inherited options", () => {
    const untrimmed = code.withOptions({ trimWhitespace: false });
    const pattern = untrimmed.withOptions().regex`\bheading[ ] `;

    expect(pattern).toBe("\\bheading[ ] ");
    expect(code.regex`\bheading[ ] `).toBe("\\bheading[ ]");
  });
});

describe("pluralise", () => {
  it("uses the singular for one and appends s for other counts", () => {
    expect(pluralise`${1} ${[1, "keyset"]}`).toBe("1 keyset");
    expect(pluralise`${0} ${[0, "keyset"]}`).toBe("0 keysets");
    expect(pluralise`${2} ${[2, "keyset"]}`).toBe("2 keysets");
    expect(pluralise`${1.5} ${[1.5, "keyset"]}`).toBe("1.5 keysets");
  });

  it("uses the supplied plural form for irregular words", () => {
    expect(pluralise`${1} ${[1, "goose", "geese"]}`).toBe("1 goose");
    expect(pluralise`${2} ${[2, "goose", "geese"]}`).toBe("2 geese");
    expect(pluralise`${0} ${[0, "person", "people"]}`).toBe("0 people");
  });

  it("combines multiple plural forms with ordinary interpolations and surrounding text", () => {
    const name = "Cherry";
    const keysets = 2;
    const designers = 1;

    expect(
      pluralise`${name}: ${keysets} ${[keysets, "keyset"]} by ${designers} ${[designers, "designer"]}.`,
    ).toBe("Cherry: 2 keysets by 1 designer.");
  });
});

describe("promiseAllKeyed", () => {
  it("awaits heterogeneous values concurrently and retains their keys and types", async () => {
    const theme = Promise.withResolvers<string>();
    const density = Promise.withResolvers<number>();
    const result = promiseAllKeyed({
      theme: theme.promise,
      density: density.promise,
      enabled: true,
    });
    density.resolve(2);
    theme.resolve("dark");

    const preferences = await result;
    expect(preferences).toEqual({ theme: "dark", density: 2, enabled: true });
    expectTypeOf(preferences).toEqualTypeOf<{
      theme: string;
      density: number;
      enabled: boolean;
    }>();
  });

  it("preserves enumerable symbols and special keys without copying hidden properties", async () => {
    const symbol = Symbol("preference");
    const input = {
      [symbol]: Promise.resolve("dark"),
      ["__proto__"]: Promise.resolve("safe"),
    };
    Object.defineProperty(input, "hidden", { value: Promise.resolve("hidden") });
    Object.setPrototypeOf(input, { inherited: Promise.resolve("inherited") });

    const result = await promiseAllKeyed(input);
    expect(Reflect.ownKeys(result)).toEqual(["__proto__", symbol]);
    expect(result[symbol]).toBe("dark");
    expect(result["__proto__"]).toBe("safe");
    expect(Object.getPrototypeOf(result)).toBe(Object.prototype);
    await expect(promiseAllKeyed({})).resolves.toEqual({});
  });

  it("rejects with the original failure when any value rejects", async () => {
    const error = new Error("Preference lookup failed");
    const pending = Promise.withResolvers<string>();
    const result = promiseAllKeyed({
      theme: pending.promise,
      density: Promise.reject(error),
    });
    await expect(result).rejects.toBe(error);
  });
});
