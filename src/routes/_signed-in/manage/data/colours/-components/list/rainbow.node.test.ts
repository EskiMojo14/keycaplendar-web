import { expect, test } from "vite-plus/test";

import { hexToOklch, sortByRainbow } from "./rainbow";

const colour = (code: string, hex: string | null) => ({ code, hex });

test("converts sRGB hex values to OKLCH", () => {
  expect(hexToOklch("#ffffff")).toMatchObject({ lightness: expect.closeTo(1, 3) });
  expect(hexToOklch("#000000")).toMatchObject({ lightness: 0, chroma: 0 });
  const red = hexToOklch("#ff0000");
  expect(red.lightness).toBeCloseTo(0.628, 3);
  expect(red.chroma).toBeCloseTo(0.258, 3);
  expect(red.hue).toBeCloseTo(29.2, 1);
});

test.each(["#fff", "#FFFFFF", "#ff000080", "ff0000"])("rejects an invalid colour: %j", (hex) => {
  expect(() => hexToOklch(hex)).toThrow(RangeError);
});

test("orders hues from red, with pinks after purples", () => {
  const sorted = sortByRainbow([
    colour("Pink", "#e91e63"),
    colour("Blue", "#2196f3"),
    colour("Yellow", "#ffeb3b"),
    colour("Purple", "#9c27b0"),
    colour("Green", "#4caf50"),
    colour("Orange", "#ff9800"),
    colour("Red", "#f44336"),
    colour("Crimson", "#dc143c"),
  ]);
  expect(sorted.map(({ code }) => code)).toEqual([
    "Crimson",
    "Red",
    "Orange",
    "Yellow",
    "Green",
    "Blue",
    "Purple",
    "Pink",
  ]);
});

test("keeps muted colours in the rainbow and puts neutrals after it from light to dark", () => {
  const sorted = sortByRainbow([
    colour("Black", "#000000"),
    colour("Blue Grey", "#607d8b"),
    colour("White", "#ffffff"),
    colour("Brown", "#795548"),
    colour("Grey", "#9e9e9e"),
    colour("Beige", "#d6c3a3"),
  ]);
  expect(sorted.map(({ code }) => code)).toEqual([
    "Brown",
    "Beige",
    "Blue Grey",
    "White",
    "Grey",
    "Black",
  ]);
});

test("lists colours without a hex last by code, and breaks ties by code", () => {
  const sorted = sortByRainbow([
    colour("Unspecified 10", null),
    colour("Second", "#ff0000"),
    colour("Unspecified 2", null),
    colour("First", "#ff0000"),
  ]);
  expect(sorted.map(({ code }) => code)).toEqual([
    "First",
    "Second",
    "Unspecified 2",
    "Unspecified 10",
  ]);
});
