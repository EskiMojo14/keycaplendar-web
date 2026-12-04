import colors from "material-colors/dist/colors.json";

type MaterialExtendedColor = keyof {
  [
    K in keyof typeof colors as (typeof colors)[K] extends { 500: string } ? K : never
  ]: (typeof colors)[K];
};

export const customExtendedColorSeeds = {
  beige: "#d6c3a3",
} as const;

export type ExtendedColor = MaterialExtendedColor | keyof typeof customExtendedColorSeeds;

export function extendedColorSeed(color: ExtendedColor): string {
  if (color === "beige") return customExtendedColorSeeds[color];
  return colors[color][500].toLowerCase();
}
