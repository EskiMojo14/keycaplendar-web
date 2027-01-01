import type {
  ColorStylePreference,
  ContrastPreference,
  DensityPreference,
  ThemePreference,
  ViewPreference,
} from "#/shared/constants/preferences";

export interface PreferenceOptionCopy {
  label: string;
  icon: string;
  canFill?: boolean;
}

export const saveError = (name: string) => `Couldn't save ${name} preference.`;

export const title = "Preferences";
export const description = "Changes are saved automatically.";
export const done = "Done";
export const appearance = "Appearance";
export const general = "General";
export const seedColor = "Seed colour";
export const restorePalette = "Use default palette";
export const applyStyleError = "This colour style could not be applied. Please try again.";
export const applyColourError = "This colour could not be applied. Please try again.";

const themeOptions: Record<ThemePreference, PreferenceOptionCopy> = {
  system: { label: "System", icon: "routine" },
  light: { label: "Light", icon: "light_mode" },
  dark: { label: "Dark", icon: "dark_mode" },
};

const contrastOptions: Record<ContrastPreference, PreferenceOptionCopy> = {
  system: { label: "System", icon: "brightness_auto" },
  standard: { label: "Standard", icon: "contrast", canFill: false },
  medium: { label: "Medium", icon: "contrast_circle", canFill: false },
  high: { label: "High", icon: "contrast_square", canFill: false },
};

const colorStyleOptions: Record<ColorStylePreference, PreferenceOptionCopy> = {
  tonal: { label: "Tonal", icon: "water_drop" },
  neutral: { label: "Neutral", icon: "format_color_reset" },
  vibrant: { label: "Vibrant", icon: "bolt" },
  expressive: { label: "Expressive", icon: "colors" },
};

const densityOptions: Record<DensityPreference, PreferenceOptionCopy> = {
  small: { label: "Small", icon: "density_small", canFill: false },
  medium: { label: "Medium", icon: "density_medium", canFill: false },
  large: { label: "Large", icon: "density_large", canFill: false },
};

const viewOptions: Record<ViewPreference, PreferenceOptionCopy> = {
  card: { label: "Card", icon: "view_array", canFill: false },
  list: { label: "List", icon: "view_list", canFill: false },
};

export const theme = { label: "Theme", options: themeOptions } as const;
export const contrast = { label: "Contrast", options: contrastOptions } as const;
export const colorStyle = { label: "Colour style", options: colorStyleOptions } as const;
export const density = { label: "Density", options: densityOptions } as const;
export const view = { label: "View", options: viewOptions } as const;

export const sound = {
  label: "Sound",
  creditPrefix: "Sounds by Google, licensed under ",
  license: "CC BY 4.0",
} as const;

export const haptics = {
  label: "Haptic feedback",
} as const;
