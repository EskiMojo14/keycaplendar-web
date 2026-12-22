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

/** Every named extended colour with its seed, in generation order. */
export function extendedColorSeeds(): Array<[ExtendedColor, string]> {
  const names = [
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    ...(Object.keys(colors) as Array<keyof typeof colors>).filter(
      (name): name is MaterialExtendedColor => {
        const shades = colors[name];
        return typeof shades === "object" && "500" in shades;
      },
    ),
    // oxlint-disable-next-line typescript/no-unsafe-type-assertion
    ...(Object.keys(customExtendedColorSeeds) as Array<keyof typeof customExtendedColorSeeds>),
  ];
  return names.map((name) => [name, extendedColorSeed(name)]);
}
