import { describe, expect, it } from "vite-plus/test";

import { katLich, wsMizu } from "#test/common/fixtures/keysets";

import { keysetPalette } from ".";

describe("keyset palettes", () => {
  it("uses the selected primary and accent colours", () => {
    expect(keysetPalette(katLich, "tonal")).toEqual({
      primary: "#dfcde7",
      accent: "#eec06e",
      preservePrimaryChroma: true,
      selector: "dfcde7.eec06e.preserved",
      href: "/palettes/v4/tonal/preserved/dfcde7/eec06e.css",
      harmonizedHref: "/harmonized-colors/v2/tonal/dfcde7.css",
    });
  });

  it("falls back to the thumbnail seed if the selected primary loses its hex", () => {
    const keyset = {
      ...katLich,
      keyset_colors: katLich.keyset_colors.map((color) =>
        color.is_primary ? { ...color, hex: null } : color,
      ),
    };
    expect(keysetPalette(keyset, "tonal")).toEqual({
      primary: "#493c59",
      accent: "#eec06e",
      preservePrimaryChroma: false,
      selector: "493c59.eec06e",
      href: "/palettes/v4/tonal/493c59/eec06e.css",
      harmonizedHref: "/harmonized-colors/v2/tonal/493c59.css",
    });
  });

  it("uses the generated tertiary when the selected accent has no hex", () => {
    const keyset = {
      ...katLich,
      keyset_colors: katLich.keyset_colors.map((color) =>
        color.is_accent ? { ...color, hex: null } : color,
      ),
    };
    expect(keysetPalette(keyset, "tonal")?.href).toBe("/palettes/v4/tonal/preserved/dfcde7.css");
  });

  it.each(["#ffffff", "#808080", "#f5f5f0", "#2b2d30"])(
    "leaves the default theme in place for a neutral %s thumbnail seed",
    (seed) => {
      const keyset = { ...katLich, seed_color: seed, keyset_colors: [] };
      expect(keysetPalette(keyset, "tonal")).toBeUndefined();
    },
  );

  it("uses a thumbnail seed with a muted but clear hue", () => {
    const keyset = { ...katLich, seed_color: "#ece6d6", keyset_colors: [] };
    expect(keysetPalette(keyset, "tonal")?.selector).toBe("ece6d6");
  });

  it("uses a neutral selected primary", () => {
    const keyset = {
      ...katLich,
      keyset_colors: katLich.keyset_colors.map((color) =>
        color.is_primary ? { ...color, hex: "#808080" } : color,
      ),
    };
    expect(keysetPalette(keyset, "tonal")?.selector).toBe("808080.eec06e.preserved");
  });

  it("uses a neutral thumbnail seed when an accent is selected", () => {
    const keyset = {
      ...katLich,
      seed_color: "#808080",
      keyset_colors: katLich.keyset_colors.filter((color) => !color.is_primary),
    };
    expect(keysetPalette(keyset, "tonal")?.selector).toBe("808080.eec06e");
  });

  it("leaves the default theme in place when no primary or thumbnail seed exists", () => {
    const keyset = { ...wsMizu, seed_color: null, keyset_colors: katLich.keyset_colors.slice(1) };
    expect(keysetPalette(keyset, "tonal")).toBeUndefined();
  });

  it("names the colour style in the addresses and the selector", () => {
    expect(keysetPalette(katLich, "vibrant")).toMatchObject({
      selector: "dfcde7.eec06e.preserved.vibrant",
      href: "/palettes/v4/vibrant/preserved/dfcde7/eec06e.css",
      harmonizedHref: "/harmonized-colors/v2/vibrant/dfcde7.css",
    });
  });
});
