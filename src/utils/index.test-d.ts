import { expectTypeOf, test } from "vite-plus/test";

import { assert, promiseAllKeyed, unsafeKeys } from ".";

test("assert narrows its condition", () => {
  const value: unknown = "ready";
  assert(typeof value === "string");

  expectTypeOf(value).toEqualTypeOf<string>();
});

test("unsafeKeys preserves the input's key types", () => {
  const symbol = Symbol("key");
  const keys = unsafeKeys({ visible: true, [symbol]: "value" });

  expectTypeOf(keys).toEqualTypeOf<Array<"visible" | typeof symbol>>();
});

test("promiseAllKeyed retains keys and awaits each value's type", () => {
  const result = promiseAllKeyed({
    theme: Promise.resolve("dark"),
    density: Promise.resolve(2),
    enabled: true,
  });

  expectTypeOf(result).toEqualTypeOf<
    Promise<{ theme: string; density: number; enabled: boolean }>
  >();
});
