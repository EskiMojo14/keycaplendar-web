import { describe, expect, it } from "vite-plus/test";

import { catalogue } from "./catalogue.fixture";
import { manufacturerColourSystem, parseColourStatement } from "./colours";

describe("parseColourStatement", () => {
  it("reads codes in the named system", () => {
    expect(parseColourStatement("GMK colors: WS1, cr and N9", catalogue)).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "N9" },
      ],
    });
  });

  it("normalises Pantone and RAL codes", () => {
    expect(parseColourStatement("Pantone colours: PQ-533C", catalogue)).toStrictEqual({
      unknown: [],
      colours: [{ system_name: "Pantone", color_code: "533 C" }],
    });
    expect(parseColourStatement("RAL colors: 9010 & 000.90.00", catalogue)).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "RAL Classic", color_code: "9010" },
        { system_name: "RAL Design", color_code: "000 90 00" },
      ],
    });
  });

  it.each([
    "Pantone colors: alphas PQ-9064c & 7493c, mods PQ-2274c & 4197c",
    "Pantone colors: 487C, 202C, 6C",
    "GMK colors: CR N9",
  ])("leaves %j, with a code outside its system's format, in the note", (line) => {
    expect(parseColourStatement(line, catalogue)).toBeUndefined();
  });

  it("reports codes missing from the catalogue", () => {
    expect(parseColourStatement("SP colors: WA, BBJ", catalogue)).toStrictEqual({
      colours: [
        { system_name: "Signature Plastics ABS", color_code: "WA" },
        { system_name: "Signature Plastics ABS", color_code: "BBJ" },
      ],
      unknown: [{ system_name: "Signature Plastics ABS", color_code: "BBJ" }],
    });
  });

  it("reads a list naming the system before each code", () => {
    expect(
      parseColourStatement("Colors: GMK CR, RAL 9010, RAL 000 90 00", catalogue),
    ).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "RAL Classic", color_code: "9010" },
        { system_name: "RAL Design", color_code: "000 90 00" },
      ],
    });
  });

  it("carries a list's system on to the codes after it", () => {
    expect(
      parseColourStatement("Colors: GMK's WS1, cr, & N9; Pantones PQ-533c and 7422 U", catalogue),
    ).toStrictEqual({
      unknown: [{ system_name: "Pantone", color_code: "7422 U" }],
      colours: [
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "N9" },
        { system_name: "Pantone", color_code: "533 C" },
        { system_name: "Pantone", color_code: "7422 U" },
      ],
    });
  });

  it("reads codes before any system in the default system", () => {
    expect(
      parseColourStatement(
        "Colors: CR, WS1, RAL 9010",
        catalogue,
        manufacturerColourSystem({ manufacturer: "GMK", material: null }),
      ),
    ).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "GMK ABS", color_code: "WS1" },
        { system_name: "RAL Classic", color_code: "9010" },
      ],
    });
  });

  it("gives each code the system for its material", () => {
    expect(
      parseColourStatement("Colors: GMK CR, XW1; SP WAN, GTL", catalogue)?.colours,
    ).toStrictEqual([
      { system_name: "GMK ABS", color_code: "CR" },
      { system_name: "GMK PBT", color_code: "XW1" },
      { system_name: "Signature Plastics PBT", color_code: "WAN" },
      { system_name: "Signature Plastics ABS", color_code: "GTL" },
    ]);
  });

  it("reads a two-word, plural possessive system name in a list", () => {
    expect(
      parseColourStatement("Colors: GMK CR; Signature Plastics' WA, GTL", catalogue),
    ).toStrictEqual({
      unknown: [],
      colours: [
        { system_name: "GMK ABS", color_code: "CR" },
        { system_name: "Signature Plastics ABS", color_code: "WA" },
        { system_name: "Signature Plastics ABS", color_code: "GTL" },
      ],
    });
  });

  it.each([
    "Colors: WS1, CR",
    "Colors: GMK T9 off-white, CR black",
    "Colors: GMK CR, custom Purple",
    "Colors: Pantone 13-0630 TN, GMK CR",
    "GMK colors: something custom",
    "Cherry colors: WS1",
  ])("ignores %s", (line) => {
    expect(parseColourStatement(line, catalogue)).toBeUndefined();
  });
});

describe("manufacturerColourSystem", () => {
  it("reads only known PBT codes for a Signature Plastics PBT set", () => {
    const system = manufacturerColourSystem({
      manufacturer: "Signature Plastics",
      material: "PBT",
    });
    expect(parseColourStatement("Colors: WAN", catalogue, system)?.colours).toStrictEqual([
      { system_name: "Signature Plastics PBT", color_code: "WAN" },
    ]);
    expect(parseColourStatement("Colors: WAN, GTL", catalogue, system)).toBeUndefined();
  });

  it("gives Signature Plastics no system for a material it has no codes for", () => {
    expect(
      manufacturerColourSystem({ manufacturer: "Signature Plastics", material: "Aluminium" }),
    ).toBeUndefined();
  });

  it("gives no system for manufacturers without one", () => {
    expect(
      manufacturerColourSystem({ manufacturer: "Keyreative", material: null }),
    ).toBeUndefined();
    expect(manufacturerColourSystem({ manufacturer: null, material: null })).toBeUndefined();
  });
});
