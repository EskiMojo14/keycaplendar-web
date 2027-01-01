import { useColorStyle } from "#/shared/components/prefs/context";

import { keysetPalette, type KeysetPaletteInput } from ".";

/** The palette for a keyset in the current colour style. */
export function useKeysetPalette(keyset: KeysetPaletteInput) {
  const { colorStyle } = useColorStyle();
  return keysetPalette(keyset, colorStyle);
}
