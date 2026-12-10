import { extendedColorSeed } from "#/shared/constants/colors";
import type { ExtendedColor } from "#/shared/constants/colors";
import { useImagePaletteSeed } from "#/shared/lib/palette/image-seed";

export function useAvatarPaletteSeed(src: string | undefined, color: ExtendedColor | undefined) {
  const seed = useImagePaletteSeed(src);
  return seed ?? (color && extendedColorSeed(color));
}
