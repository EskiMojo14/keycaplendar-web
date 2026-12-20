import { describe, expect, it } from "vite-plus/test";

import { code } from "#/utils";

import { matchMissingHex } from "./lookup";
import { readPantoneChart, readRalClassicChart, readRalDesignBook } from "./sources";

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
      found: [{ system_name: "Pantone", code: "100 C", hex: "#f6eb61" }],
      missing: [
        { system_name: "Pantone", code: "9999 C" },
        { system_name: "RAL Design", code: "010 40 53" },
      ],
    });
  });
});
