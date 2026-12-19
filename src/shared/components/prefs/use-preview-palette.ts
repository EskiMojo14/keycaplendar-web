import { useEffect, useState } from "react";

export interface PreviewPalette {
  /** The `data-palette` value the preview stylesheet targets. */
  palette: string;
  stylesheet: string;
}

/**
 * Generates the stylesheet for a seed colour preview. The generator brings the
 * colour maths library, so it loads on the first preview rather than with every
 * page. The previous preview stays applied until the next one is ready, so the
 * palette never falls back to the default while the generator loads.
 */
export function usePreviewPalette(previewColor: string | undefined): PreviewPalette | undefined {
  const [preview, setPreview] = useState<PreviewPalette>();
  // Forget an ended preview, so the next one cannot briefly show its colour.
  if (previewColor === undefined && preview !== undefined) setPreview(undefined);

  useEffect(() => {
    if (previewColor === undefined) return undefined;
    let cancelled = false;
    const palette = previewColor.slice(1);
    import("#/shared/lib/palette/palette-stylesheet")
      .then(({ hexToPaletteStylesheet }) => {
        if (!cancelled) setPreview({ palette, stylesheet: hexToPaletteStylesheet(palette) });
      })
      .catch((error: unknown) => {
        // The saved colour still applies once the change is saved.
        console.error("Could not preview the seed colour.", error);
      });
    return () => {
      cancelled = true;
    };
  }, [previewColor]);

  return previewColor === undefined ? undefined : preview;
}
