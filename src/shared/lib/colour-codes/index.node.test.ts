import { describe, expect, it } from "vite-plus/test";

import { colourCodeExample, normalizeColourCode } from ".";

describe("normalizeColourCode", () => {
  it.each([
    ["GMK ABS", " ws1 ", "WS1"],
    ["GMK ABS", "GMK cr", "CR"],
    ["GMK ABS", "GMK", "GMK"],
    ["GMK PBT", "GMK xw1", "XW1"],
    ["Signature Plastics ABS", "SP bfk", "BFK"],
    ["Signature Plastics PBT", "SP wan", "WAN"],
    ["Signature Plastics ABS", "Signature Plastics GD", "GD"],
    ["Pantone", "100 C", "100 C"],
    ["Pantone", "100c", "100 C"],
    ["Pantone", "PMS 100c", "100 C"],
    ["Pantone", "pantone100  c", "100 C"],
    ["Pantone", "PQ-100C", "100 C"],
    ["Pantone", "PQ413c", "413 C"],
    ["Pantone", "10393c", "10393 C"],
    ["Pantone", "p100-1c", "P 100-1 C"],
    ["Pantone", "P 52-8 C", "P 52-8 C"],
    ["Pantone", "100cp", "100 CP"],
    ["Pantone", "100 up", "100 UP"],
    ["Pantone", "802 xgc", "802 XGC"],
    ["Pantone", "19-4052tcx", "19-4052 TCX"],
    ["Pantone", "13-0630tn", "13-0630 TN"],
    ["Pantone", "cool gray 11c", "Cool Gray 11 C"],
    ["Pantone", "Cool Grey 5C", "Cool Gray 5 C"],
    ["Pantone", "PROCESS BLUE c", "Process Blue C"],
    ["Pantone", "magenta 0521 U", "Magenta 0521 U"],
    ["RAL Classic", "8019", "8019"],
    ["RAL Classic", "RAL 8019", "8019"],
    ["RAL Classic", "ral8019", "8019"],
    ["RAL Design", "010 80 20", "010 80 20"],
    ["RAL Design", "RAL 0108020", "010 80 20"],
    ["RAL Design", "010.80.20", "010 80 20"],
    ["Custom", "  Light   blue ", "Light blue"],
  ])("writes %s %j as %j", (system_name, code, expected) => {
    expect(normalizeColourCode({ system_name, code })).toEqual({ success: true, code: expected });
  });

  it.each([
    ["Pantone", "100", "100 C"],
    ["Pantone", "PMS", "100 C"],
    ["Pantone", "Process Blue", "100 C"],
    ["RAL Classic", "801", "8019"],
    ["RAL Classic", "RAL", "8019"],
    ["RAL Design", "010 80", "010 80 20"],
    ["GMK ABS", "  ", "WS1"],
    ["GMK ABS", "light blue", "WS1"],
    ["GMK ABS", "CR N9", "WS1"],
    ["Signature Plastics ABS", "SP BFKXY", "BFK"],
    ["Pantone", "6C", "100 C"],
    ["Pantone", "alphas PQ-9064c", "100 C"],
    ["Pantone", "Mods PQ-2274 C", "100 C"],
  ])("rejects %s %j", (system_name, code, example) => {
    expect(normalizeColourCode({ system_name, code })).toEqual({ success: false, example });
  });
});

describe("colourCodeExample", () => {
  it("gives examples for known systems only", () => {
    expect(colourCodeExample("Pantone")).toBe("100 C");
    expect(colourCodeExample("Custom")).toBeUndefined();
    expect(colourCodeExample("toString")).toBeUndefined();
  });
});
