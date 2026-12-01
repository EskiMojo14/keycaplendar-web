import type colors from "material-colors/dist/colors.json";

export type ExtendedColor = keyof {
  [
    K in keyof typeof colors as (typeof colors)[K] extends { 500: string } ? K : never
  ]: (typeof colors)[K];
};
