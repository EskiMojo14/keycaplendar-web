import { describe, expect, it } from "vite-plus/test";

import { colourCatalogue, staleIssueIds } from "./database";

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

describe("staleIssueIds", () => {
  const stored = [
    { id: 1, subject: "fixed", reason: "legacy_invalid_date" },
    { id: 2, subject: "still-wrong", reason: "legacy_invalid_date" },
    { id: 3, subject: "still-wrong", reason: "legacy_material_conflict" },
    { id: 4, subject: "fixed", reason: "possible_duplicate" },
    { id: 5, subject: "unchecked", reason: "legacy_invalid_date" },
  ];
  const raised = new Map([
    ["still-wrong", [{ reason: "legacy_invalid_date", details: "The launch could not be read." }]],
  ]);

  it("picks the import's issues that a checked subject no longer has", () => {
    expect(staleIssueIds({ stored, raised, checked: new Set(["fixed", "still-wrong"]) })).toEqual([
      1, 3,
    ]);
  });

  it("checks every subject when none are listed", () => {
    expect(staleIssueIds({ stored, raised, checked: undefined })).toEqual([1, 3, 5]);
  });
});
