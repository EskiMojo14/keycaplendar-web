import { describe, expect, it } from "vite-plus/test";

import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { keysetPalette } from "./keysets";

describe("keyset palettes", () => {
  it("uses the selected primary and accent colours", () => {
    expect(keysetPalette(katLich)).toEqual({
      primary: "#dfcde7",
      accent: "#eec06e",
      selector: "dfcde7.eec06e",
      href: "/palettes/v1/dfcde7/eec06e.css",
      harmonizedHref: "/harmonized-colors/v1/dfcde7.css",
    });
  });

  it("falls back to the thumbnail seed if the selected primary loses its hex", () => {
    const keyset = {
      ...katLich,
      keyset_colors: katLich.keyset_colors.map((color) =>
        color.is_primary ? { ...color, hex: null } : color,
      ),
    };
    expect(keysetPalette(keyset)).toEqual({
      primary: "#493c59",
      accent: "#eec06e",
      selector: "493c59.eec06e",
      href: "/palettes/v1/493c59/eec06e.css",
      harmonizedHref: "/harmonized-colors/v1/493c59.css",
    });
  });

  it("uses the generated tertiary when the selected accent has no hex", () => {
    const keyset = {
      ...katLich,
      keyset_colors: katLich.keyset_colors.map((color) =>
        color.is_accent ? { ...color, hex: null } : color,
      ),
    };
    expect(keysetPalette(keyset)?.href).toBe("/palettes/v1/dfcde7.css");
  });

  it("leaves the default theme in place when no primary or thumbnail seed exists", () => {
    const keyset = { ...wsMizu, seed_color: null, keyset_colors: katLich.keyset_colors.slice(1) };
    expect(keysetPalette(keyset)).toBeUndefined();
  });
});
