import { extendedColorSeed } from "#/shared/constants/colors";
import type { ExtendedColor } from "#/shared/constants/colors";
import { useImagePaletteSeed } from "#/shared/lib/palette/image-seed";

export interface AvatarPaletteSeed {
  seed: string;
  /**
   * Whether the seed comes from the avatar image rather than its colour. The image then hides the
   * coloured initial, so the palette's harmonised colours are unused.
   */
  fromImage: boolean;
}

export function useAvatarPaletteSeed(
  src: string | undefined,
  color: ExtendedColor | undefined,
): AvatarPaletteSeed | undefined {
  const imageSeed = useImagePaletteSeed(src);
  if (imageSeed) return { seed: imageSeed, fromImage: true };
  return color && { seed: extendedColorSeed(color), fromImage: false };
}
