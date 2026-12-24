import { describe, expect, it } from "vite-plus/test";

import { findColourHex, indexColourHexLookup } from "./colour-hex-lookup.server";

const index = indexColourHexLookup({
  "GMK ABS": { WS1: "#f6f1e7" },
  Pantone: { "100 C": "#f6eb61" },
  "RAL Classic": { "1000": "#cdba88" },
  "RAL Design": { "010 40 53": "#a46a3a" },
});

describe("findColourHex", () => {
  it.each([
    ["GMK ABS", "WS1", "#f6f1e7"],
    ["GMK ABS", " ws1 ", "#f6f1e7"],
    ["Pantone", "100 C", "#f6eb61"],
    ["Pantone", "PMS 100c", "#f6eb61"],
    ["Pantone", "pantone 100 C", "#f6eb61"],
    ["Pantone", "PMS100C", "#f6eb61"],
    ["Pantone", "Pantone100 C", "#f6eb61"],
    ["RAL Classic", "RAL 1000", "#cdba88"],
    ["RAL Classic", "ral1000", "#cdba88"],
    ["RAL Design", "0104053", "#a46a3a"],
  ])("finds %s %j", (system_name, code, hex) => {
    expect(findColourHex(index, { system_name, code })).toBe(hex);
  });

  it("matches only within the named system", () => {
    expect(findColourHex(index, { system_name: "Pantone", code: "WS1" })).toBeNull();
    expect(findColourHex(index, { system_name: "Unknown", code: "WS1" })).toBeNull();
  });

  it("does not treat a bare prefix as a code", () => {
    expect(findColourHex(index, { system_name: "GMK", code: "RAL" })).toBeNull();
  });
});
