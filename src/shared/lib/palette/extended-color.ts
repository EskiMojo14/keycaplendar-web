import {
  argbFromHex,
  DynamicScheme,
  Hct,
  hexFromArgb,
  TonalPalette,
  Variant,
} from "@material/material-color-utilities";

export interface ExtendedColorTokens {
  color: string;
  onColor: string;
  colorContainer: string;
  onColorContainer: string;
}

const contrastLevels = {
  standard: 0,
  medium: 0.5,
  high: 1,
} as const;

const hexPattern = /^#[0-9a-f]{6}$/;

function lightDark(lightColor: number, darkColor: number): string {
  const light = hexFromArgb(lightColor);
  const dark = hexFromArgb(darkColor);
  return `light-dark(${light}, ${dark})`;
}

export function extendedColorTokens(
  hex: string,
  contrast: keyof typeof contrastLevels = "standard",
): ExtendedColorTokens {
  if (hex.length !== 7 || !hexPattern.test(hex)) {
    throw new RangeError("Color must be an opaque sRGB color in lowercase #rrggbb format");
  }

  const argb = argbFromHex(hex);
  const sourceColorHct = Hct.fromInt(argb);
  const primaryPalette = TonalPalette.fromHct(sourceColorHct);
  const options = {
    sourceColorHct,
    primaryPalette,
    variant: Variant.TONAL_SPOT,
    contrastLevel: contrastLevels[contrast],
  };
  const light = new DynamicScheme({ ...options, isDark: false });
  const dark = new DynamicScheme({ ...options, isDark: true });

  return {
    color: lightDark(light.primary, dark.primary),
    onColor: lightDark(light.onPrimary, dark.onPrimary),
    colorContainer: lightDark(light.primaryContainer, dark.primaryContainer),
    onColorContainer: lightDark(light.onPrimaryContainer, dark.onPrimaryContainer),
  };
}
