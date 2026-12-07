import { createClientOnlyFn } from "@tanstack/react-start";
import { startTransition, useEffect, useState } from "react";

interface ImageSeed {
  src: string;
  seed: string | null;
}

export const imageUrlToSeedColor = createClientOnlyFn(
  async (src: string): Promise<string | null> => {
    const image = new Image();
    image.crossOrigin = "anonymous";
    image.src = src;
    await image.decode();

    const scale = Math.min(1, 128 / Math.max(image.naturalWidth, image.naturalHeight));
    const canvas = document.createElement("canvas");
    canvas.width = Math.max(1, Math.round(image.naturalWidth * scale));
    canvas.height = Math.max(1, Math.round(image.naturalHeight * scale));
    const context = canvas.getContext("2d");
    if (!context) throw new Error("Canvas 2D image decoding is unavailable");
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    const pixels = context.getImageData(0, 0, canvas.width, canvas.height);
    const { imageToSeedColor } = await import("#/shared/lib/palette/image-palette");
    return imageToSeedColor(pixels);
  },
);

export function useImagePaletteSeed(src: string | undefined) {
  const [imageSeed, setImageSeed] = useState<ImageSeed | null>(null);

  useEffect(() => {
    if (!src) return undefined;
    let active = true;
    void imageUrlToSeedColor(src).then(
      (seed) => {
        if (active) {
          // Palette stylesheets can suspend; keep the current content and focus intact.
          startTransition(() => setImageSeed({ src, seed }));
        }
      },
      (error: unknown) => {
        if (active) console.warn("Could not derive a palette from an image.", error);
      },
    );
    return () => {
      active = false;
    };
  }, [src]);

  return imageSeed && imageSeed.src === src ? imageSeed.seed : null;
}
