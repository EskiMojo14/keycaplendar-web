import { useDebouncedValue } from "@tanstack/react-pacer";
import { useEffect, useState } from "react";

import type { hexToHarmonizedColorStylesheet } from "#/shared/lib/palette/harmonized-color-stylesheet";
import type { hexToPaletteStylesheet } from "#/shared/lib/palette/palette-stylesheet";
import { promiseAllKeyed } from "#/utils";

export interface PreviewPalette {
  /** The `data-palette` value the preview stylesheet targets. */
  palette: string;
  stylesheet: string;
  /**
   * The harmonised extended colours for the page's palette scope, or `undefined` until the preview
   * colour settles. Keyset palette scopes keep their own harmonised colours.
   */
  harmonizedStylesheet: string | undefined;
}

interface Generators {
  palette: typeof hexToPaletteStylesheet;
  harmonized: typeof hexToHarmonizedColorStylesheet;
}

/**
 * Harmonised colours take far longer to generate than a palette, so they follow the preview only
 * once it pauses, rather than on every frame of a drag.
 */
const harmonizedPreviewWait = 150;
/** Matches only the document's palette scope, so the stylesheet stays the same as the palette changes. */
const harmonizedPreviewSelector = "body[data-palette]";

let generators: Generators | undefined;
let generatorRequest: Promise<void> | undefined;
let lastPalette: { palette: string; stylesheet: string } | undefined;
let lastHarmonized: { palette: string; stylesheet: string } | undefined;

/**
 * Loads the preview stylesheet generators, which bring the colour maths
 * library. Once they have loaded, every preview applies in the same render that
 * sets it, so a view transition can capture the new palette. Failures are
 * logged rather than thrown; the saved colour still applies once it is saved.
 */
export function loadPreviewPalette(): Promise<void> {
  generatorRequest ??= promiseAllKeyed({
    palette: import("#/shared/lib/palette/palette-stylesheet"),
    harmonized: import("#/shared/lib/palette/harmonized-color-stylesheet"),
  }).then(
    ({ palette, harmonized }) => {
      generators = {
        palette: palette.hexToPaletteStylesheet,
        harmonized: harmonized.hexToHarmonizedColorStylesheet,
      };
    },
    (error: unknown) => {
      generatorRequest = undefined;
      console.error("Could not preview the seed colour.", error);
    },
  );
  return generatorRequest;
}

/**
 * Generates the stylesheets for a seed colour preview. The generators load on
 * the first preview rather than with every page; until then the saved palette
 * stays applied.
 */
export function usePreviewPalette(previewColor: string | undefined): PreviewPalette | undefined {
  const [loadedGenerators, setLoadedGenerators] = useState<Generators>();
  const [settledColor] = useDebouncedValue(previewColor, { wait: harmonizedPreviewWait });

  useEffect(() => {
    if (previewColor === undefined || generators) return undefined;
    let cancelled = false;
    void loadPreviewPalette().then(() => {
      if (!cancelled && generators) setLoadedGenerators(generators);
    });
    return () => {
      cancelled = true;
    };
  }, [previewColor]);

  // Pass the generators this hook loaded, so the compiler recomputes the
  // preview when they arrive; ones loaded before the preview began are read directly.
  return previewColor === undefined
    ? undefined
    : previewPalette({
        palette: previewColor.slice(1),
        harmonizedPalette: settledColor?.slice(1),
        loadedGenerators,
      });
}

/** Generates a preview once the generators have loaded, reusing the latest results. */
function previewPalette({
  palette,
  harmonizedPalette,
  loadedGenerators,
}: {
  palette: string;
  harmonizedPalette: string | undefined;
  loadedGenerators: Generators | undefined;
}): PreviewPalette | undefined {
  const generate = loadedGenerators ?? generators;
  if (!generate) return undefined;
  if (lastPalette?.palette !== palette) {
    lastPalette = { palette, stylesheet: generate.palette(palette) };
  }
  if (harmonizedPalette !== undefined && lastHarmonized?.palette !== harmonizedPalette) {
    lastHarmonized = {
      palette: harmonizedPalette,
      stylesheet: generate.harmonized(harmonizedPalette, { selector: harmonizedPreviewSelector }),
    };
  }
  return {
    palette,
    stylesheet: lastPalette.stylesheet,
    harmonizedStylesheet: harmonizedPalette === undefined ? undefined : lastHarmonized?.stylesheet,
  };
}
