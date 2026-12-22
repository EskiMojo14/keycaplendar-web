import { useEffect, useState } from "react";

import { promiseAllKeyed } from "#/utils";

export interface PreviewPalette {
  /** The `data-palette` value the preview stylesheet targets. */
  palette: string;
  stylesheet: string;
}

type Generator = (hex: string) => string;

let generator: Generator | undefined;
let generatorRequest: Promise<void> | undefined;
let lastPreview: PreviewPalette | undefined;

/**
 * Loads the preview stylesheet generator, which brings the colour maths
 * library. Once it has loaded, every preview applies in the same render that
 * sets it, so a view transition can capture the new palette. Failures are
 * logged rather than thrown; the saved colour still applies once it is saved.
 */
export function loadPreviewPalette(): Promise<void> {
  generatorRequest ??= promiseAllKeyed({
    palette: import("#/shared/lib/palette/palette-stylesheet"),
    harmonized: import("#/shared/lib/palette/harmonized-color-stylesheet"),
  }).then(
    ({ palette, harmonized }) => {
      generator = (hex) =>
        `${palette.hexToPaletteStylesheet(hex)}\n${harmonized.hexToHarmonizedColorStylesheet(hex)}`;
    },
    (error: unknown) => {
      generatorRequest = undefined;
      console.error("Could not preview the seed colour.", error);
    },
  );
  return generatorRequest;
}

/**
 * Generates the stylesheet for a seed colour preview. The generator loads on
 * the first preview rather than with every page; until then the saved palette
 * stays applied.
 */
export function usePreviewPalette(previewColor: string | undefined): PreviewPalette | undefined {
  const [loadedGenerator, setLoadedGenerator] = useState<Generator>();

  useEffect(() => {
    if (previewColor === undefined || generator) return undefined;
    let cancelled = false;
    void loadPreviewPalette().then(() => {
      if (!cancelled && generator) setLoadedGenerator(() => generator);
    });
    return () => {
      cancelled = true;
    };
  }, [previewColor]);

  // Pass the generator this hook loaded, so the compiler recomputes the
  // preview when it arrives; one loaded before the preview began is read directly.
  return previewColor === undefined
    ? undefined
    : previewPalette(previewColor.slice(1), loadedGenerator);
}

/** Generates a preview once the generator has loaded, reusing the latest result. */
function previewPalette(palette: string, loadedGenerator: Generator | undefined) {
  const generate = loadedGenerator ?? generator;
  if (!generate) return undefined;
  if (lastPreview?.palette !== palette) {
    lastPreview = { palette, stylesheet: generate(palette) };
  }
  return lastPreview;
}
