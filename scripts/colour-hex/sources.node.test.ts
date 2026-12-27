import { describe, expect, it } from "vite-plus/test";

import { code } from "#/utils";

import { matchMissingHex } from "./lookup";
import manufacturerColours from "./manufacturer-colours.json" with { type: "json" };
import {
  readGmkChart,
  readPantoneChart,
  readRalClassicChart,
  readRalDesignBook,
  readSignaturePlasticsAbsChart,
} from "./sources";

describe("readPantoneChart", () => {
  it("reads linked and plain entries with lower-case hex", () => {
    const html = code.html`
      <p><b><a href="/products/c">PANTONE 100 C</a></b><br>HEX: F6EB61<br>RGB: 246, 235, 97</p>
      <p><b>PANTONE 100 CP</b><br>HEX: FCEA76<br>RGB: 252, 234, 118</p>
      <p><b>PANTONE Yellow 0131 C</b><br>HEX: F2F0A1<br>RGB: 242, 240, 161</p>
    `;
    expect(readPantoneChart(html)).toEqual(
      new Map([
        ["100 C", "#f6eb61"],
        ["100 CP", "#fcea76"],
        ["Yellow 0131 C", "#f2f0a1"],
      ]),
    );
  });
});

describe("readRalClassicChart", () => {
  it("reads each colour's code and hex attributes", () => {
    const html = code.html`
      <li data-n="Green beige" data-c="1000" data-h="#CDBA88" data-rgb="205, 186, 136"></li>
      <li data-n="Beige" data-c="1001" data-h="#D0B084" data-rgb="208, 176, 132"></li>
    `;
    expect(readRalClassicChart(html)).toEqual(
      new Map([
        ["1000", "#cdba88"],
        ["1001", "#d0b084"],
      ]),
    );
  });
});

describe("readRalDesignBook", () => {
  it("keys colours by the code without its RAL prefix", () => {
    expect(
      readRalDesignBook([
        [147586, "RAL 000 15 00", "Ink black", "252626"],
        [1, "RAL 010 40 53", "Primal red", "9B274D"],
        [2, "Not RAL", "Other", "000000"],
      ]),
    ).toEqual(
      new Map([
        ["000 15 00", "#252626"],
        ["010 40 53", "#9b274d"],
      ]),
    );
  });

  it("rejects a book that is not a list", () => {
    expect(() => readRalDesignBook({})).toThrow("not a list");
  });
});

describe("readGmkChart", () => {
  it("reads each row's code and hex", () => {
    const html = code.html`
      <table><thead><tr><th>Code<th>R<th>G<th>B<th>Hex<tbody>
      <tr><td style="text-align: center">GE1<td>235<td>212<td>0<td>#EBD400
      <tr><td style="text-align: center">WS1<td>247<td>242<td>234<td>#f7f2ea
      </table>
    `;
    expect(readGmkChart(html)).toEqual(
      new Map([
        ["GE1", "#ebd400"],
        ["WS1", "#f7f2ea"],
      ]),
    );
  });
});

describe("readSignaturePlasticsAbsChart", () => {
  it("reads each row's code and hex, ignoring remarks after the code", () => {
    const html = code.html`
      <table><tr><th>Color Sample<th>Color Code<th>RGB Code<th>HEX Code<th>Color Chip
      <tr><th>&#160;<th><b> RAC </b><th>164, 33, 27 &#173;<th>#A4211B<th><img alt="colorRAC" />
      <tr><th>&#160;<th><b> YCA (glow) </b><th>194, 192, 169 &#173;<th>#c2c0a9<th><img alt="colorYCA" />
      <tr><th>&#160;<th><b> RR <br />(No longer active)</b><th>202, 26, 14 &#173;<th>#ca1a0e<th><img alt="colorRR" />
      </table>
    `;
    expect(readSignaturePlasticsAbsChart(html)).toEqual(
      new Map([
        ["RAC", "#a4211b"],
        ["YCA", "#c2c0a9"],
        ["RR", "#ca1a0e"],
      ]),
    );
  });
});

describe("matchMissingHex", () => {
  it("splits codes the lookup knows from those it does not", () => {
    const lookup = { Pantone: { "100 C": "#f6eb61" }, "RAL Classic": { "1000": "#cdba88" } };
    expect(
      matchMissingHex(lookup, [
        { system_name: "Pantone", code: "100 C" },
        { system_name: "Pantone", code: "9999 C" },
        { system_name: "RAL Design", code: "010 40 53" },
      ]),
    ).toEqual({
      found: [{ system_name: "Pantone", code: "100 C", hex: "#f6eb61", allow_copy: false }],
      missing: [
        { system_name: "Pantone", code: "9999 C" },
        { system_name: "RAL Design", code: "010 40 53" },
      ],
    });
  });

  it("allows copying only hexes that are the manufacturer's current value", () => {
    const system_name = "Signature Plastics ABS";
    const { BFU } = manufacturerColours[system_name];
    const lookup = { [system_name]: { BFU, BED: "#000000" } };
    expect(
      matchMissingHex(lookup, [
        { system_name, code: "BFU" },
        { system_name, code: "BED" },
      ]).found,
    ).toEqual([
      { system_name, code: "BFU", hex: BFU, allow_copy: true },
      { system_name, code: "BED", hex: "#000000", allow_copy: false },
    ]);
  });
});
