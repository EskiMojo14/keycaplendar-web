import type {
  ContrastPreference,
  DensityPreference,
  ThemePreference,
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
export const general = "General";
export const seedColor = "Seed colour";
export const restorePalette = "Use default palette";

export const theme = {
  label: "Theme",
  options: {
    system: { label: "System", icon: "routine" },
    light: { label: "Light", icon: "light_mode" },
    dark: { label: "Dark", icon: "dark_mode" },
  } as const satisfies Record<ThemePreference, PreferenceOptionCopy>,
} as const;

export const contrast = {
  label: "Contrast",
  options: {
    system: { label: "System", icon: "brightness_auto" },
    standard: { label: "Standard", icon: "contrast", canFill: false },
    medium: { label: "Medium", icon: "contrast_circle", canFill: false },
    high: { label: "High", icon: "contrast_square", canFill: false },
  } as const satisfies Record<ContrastPreference, PreferenceOptionCopy>,
} as const;

export const density = {
  label: "Density",
  options: {
    small: { label: "Small", icon: "density_small", canFill: false },
    medium: { label: "Medium", icon: "density_medium", canFill: false },
    large: { label: "Large", icon: "density_large", canFill: false },
  } as const satisfies Record<DensityPreference, PreferenceOptionCopy>,
} as const;

export const sound = {
  label: "Sound",
  creditPrefix: "Sounds by Google, licensed under ",
  license: "CC BY 4.0",
} as const;

export const haptics = {
  label: "Haptic feedback",
} as const;
