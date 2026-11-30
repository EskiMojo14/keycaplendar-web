import { describe, expect, expectTypeOf, it } from "vite-plus/test";

import { promiseAllKeyed } from "./index";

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
