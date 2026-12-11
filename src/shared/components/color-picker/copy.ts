import type { ExtendedColor } from "#/shared/constants/colors";
import { pluralise } from "#/utils";

export const hex = "Hex colour";
export const chooseColor = "Choose colour";
export const noValidColour = "No valid hex colour entered. The picker starts at black.";
export const hue = "Hue";
export const chroma = "Chroma";
export const tone = "Tone";
export const presetColors = "Preset colours";

export const hueValueText = (degrees: number) => pluralise`${degrees} ${[degrees, "degree"]}`;

export const colourLabels: Record<ExtendedColor, string> = {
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
  beige: "Beige",
  grey: "Grey",
  "blue-grey": "Blue Grey",
};
export const invalidHex = "Enter a valid hex colour, such as #009bcd.";
