import type colors from "material-colors/dist/colors.json";

export const hex = "Hex color";
export const chooseColor = "Choose color";
export const hue = "Hue";
export const chroma = "Chroma";
export const tone = "Tone";
export const presetColors = "Preset colors";

export const hueValueText = (degrees: number) => `${degrees} degrees`;

export type PresetColor = keyof {
  [
    K in keyof typeof colors as (typeof colors)[K] extends { 500: string } ? K : never
  ]: (typeof colors)[K];
};

export const colourLabels: Record<PresetColor, string> = {
  red: "Red",
  pink: "Pink",
  purple: "Purple",
  "deep-purple": "Deep Purple",
  indigo: "Indigo",
  blue: "Blue",
  "light-blue": "Light Blue",
  cyan: "Cyan",
  teal: "Teal",
  green: "Green",
  "light-green": "Light Green",
  lime: "Lime",
  yellow: "Yellow",
  amber: "Amber",
  orange: "Orange",
  "deep-orange": "Deep Orange",
  brown: "Brown",
  grey: "Grey",
  "blue-grey": "Blue Grey",
};
