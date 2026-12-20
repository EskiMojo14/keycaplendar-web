import { describe, expect, it } from "vite-plus/test";

import { colourCatalogue } from "./database";

describe("colourCatalogue", () => {
  it("includes systems without codes, so notes can add their first codes", () => {
    expect(
      colourCatalogue({
        systems: ["Pantone", "RAL Classic"],
        colours: [{ system: "Pantone", code: "7422 C" }],
      }),
    ).toEqual(
      new Map([
        ["Pantone", new Set(["7422 C"])],
        ["RAL Classic", new Set()],
      ]),
    );
  });
});
