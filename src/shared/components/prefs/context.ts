import { createOptionalContext } from "required-react-context";

import {
  themePreference,
  contrastPreference,
  colorStylePreference,
  densityPreference,
  seedColorPreference,
  soundPreference,
  hapticsPreference,
  viewPreference,
  type ThemePreference,
  type ContrastPreference,
  type ColorStylePreference,
  type DensityPreference,
  type ViewPreference,
} from "#/shared/constants/preferences";

export type PrefContextValue<Name extends string, Value> = Record<Name, Value> &
  Record<`set${Capitalize<Name>}`, (value: Value) => void>;

function missingProvider(): never {
  throw new Error("Preference updates require a preference provider.");
}

export const { ThemeContext, useTheme } = createOptionalContext<
  PrefContextValue<"theme", ThemePreference>
>({
  theme: themePreference.defaultValue,
  setTheme: missingProvider,
}).with({ name: "theme" });

export const { ContrastContext, useContrast } = createOptionalContext<
  PrefContextValue<"contrast", ContrastPreference>
>({
  contrast: contrastPreference.defaultValue,
  setContrast: missingProvider,
}).with({ name: "contrast" });

export const { ColorStyleContext, useColorStyle } = createOptionalContext<
  PrefContextValue<"colorStyle", ColorStylePreference>
>({
  colorStyle: colorStylePreference.defaultValue,
  setColorStyle: missingProvider,
}).with({ name: "colorStyle" });

export const { DensityContext, useDensity } = createOptionalContext<
  PrefContextValue<"density", DensityPreference>
>({
  density: densityPreference.defaultValue,
  setDensity: missingProvider,
}).with({ name: "density" });

export const { ViewContext, useView } = createOptionalContext<
  PrefContextValue<"view", ViewPreference>
>({
  view: viewPreference.defaultValue,
  setView: missingProvider,
}).with({ name: "view" });

export interface SeedColorOptions {
  accentColor?: string | null;
  /** Keeps the seed's own chroma, as a keyset's assigned primary does. */
  preservePrimaryChroma?: boolean;
}

interface SeedColorContextValue extends SeedColorOptions {
  seedColor: string | null;
  setSeedColor: (value: string | null, options?: SeedColorOptions) => void;
}

export const { SeedColorContext, useSeedColor } = createOptionalContext<SeedColorContextValue>({
  seedColor: seedColorPreference.defaultValue,
  accentColor: null,
  preservePrimaryChroma: false,
  setSeedColor: missingProvider,
}).with({ name: "seedColor" });

export const { SoundContext, useSound } = createOptionalContext<PrefContextValue<"sound", boolean>>(
  {
    sound: soundPreference.defaultValue,
    setSound: missingProvider,
  },
).with({ name: "sound" });

export const { HapticsContext, useHaptics } = createOptionalContext<
  PrefContextValue<"haptics", boolean>
>({
  haptics: hapticsPreference.defaultValue,
  setHaptics: missingProvider,
}).with({ name: "haptics" });

interface SeedColorPreviewContextValue {
  previewColor: string | undefined;
  setPreviewColor: (value: string | undefined) => void;
}

export const { SeedColorPreviewContext, useSeedColorPreview } =
  createOptionalContext<SeedColorPreviewContextValue>({
    previewColor: undefined,
    setPreviewColor: missingProvider,
  }).with({ name: "seedColorPreview" });
