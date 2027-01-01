import { useMutation } from "@tanstack/react-query";
import type { UseMutationOptions } from "@tanstack/react-query";
import { rootRouteId, useRouter } from "@tanstack/react-router";
import { startTransition, useActionState, useOptimistic, useState } from "react";
import type { Context, ReactNode } from "react";

import type { SeedPalettePreference } from "#/shared/constants/preferences";
import {
  setThemePreference,
  setContrastPreference,
  setColorStylePreference,
  setDensityPreference,
  setViewPreference,
  setSeedColorPreference,
  setSoundPreference,
  setHapticsPreference,
} from "#/shared/lib/preferences";
import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

import {
  ThemeContext,
  ContrastContext,
  ColorStyleContext,
  DensityContext,
  SeedColorContext,
  SeedColorPreviewContext,
  SoundContext,
  HapticsContext,
  ViewContext,
} from "./context";
import * as copy from "./copy";

interface PrefProviderProps<Value> {
  value: Value;
  children: ReactNode;
}

function createPrefProvider<Value, ContextValue>(
  name: string,
  PrefContext: Context<ContextValue>,
  save: () => UseMutationOptions<void, Error, Value>,
  contextValue: (value: Value, setValue: (value: Value) => void) => ContextValue,
) {
  function PrefProvider({ value, children }: PrefProviderProps<Value>) {
    const router = useRouter();
    const dispatch = useAppDispatch();
    const mutation = useMutation(save());
    const [optimisticValue, setOptimisticValue] = useOptimistic(value);
    const [, savePref] = useActionState<null, Value>(async (_, data) => {
      try {
        await mutation.mutateAsync(data);
        await router.invalidate({
          filter: (match) => match.id === rootRouteId,
          sync: true,
        });
      } catch (error) {
        console.error(`Unable to update ${name} preference`, error);
        dispatch(
          showSnackbar({ message: copy.saveError(name), showCloseButton: true, sound: "error" }),
        );
      }
      return null;
    }, null);

    function setPref(data: Value) {
      startTransition(() => {
        setOptimisticValue(data);
        savePref(data);
      });
    }

    const providedValue = contextValue(optimisticValue, setPref);
    return <PrefContext value={providedValue}>{children}</PrefContext>;
  }

  PrefProvider.displayName = `${name}PreferenceProvider`;
  return PrefProvider;
}

export const ThemeProvider = createPrefProvider(
  "theme",
  ThemeContext,
  setThemePreference,
  (theme, setTheme) => ({ theme, setTheme }),
);

export const ContrastProvider = createPrefProvider(
  "contrast",
  ContrastContext,
  setContrastPreference,
  (contrast, setContrast) => ({ contrast, setContrast }),
);

export const ColorStyleProvider = createPrefProvider(
  "colour style",
  ColorStyleContext,
  setColorStylePreference,
  (colorStyle, setColorStyle) => ({ colorStyle, setColorStyle }),
);

export const DensityProvider = createPrefProvider(
  "density",
  DensityContext,
  setDensityPreference,
  (density, setDensity) => ({ density, setDensity }),
);

export const ViewProvider = createPrefProvider(
  "view",
  ViewContext,
  setViewPreference,
  (view, setView) => ({ view, setView }),
);

export const SeedColorProvider = createPrefProvider(
  copy.seedColor,
  SeedColorContext,
  setSeedColorPreference,
  (palette: SeedPalettePreference, setPalette) => ({
    seedColor: palette.seedColor,
    accentColor: palette.accentColor,
    preservePrimaryChroma: palette.preservePrimaryChroma,
    setSeedColor: (seedColor, { accentColor = null, preservePrimaryChroma = false } = {}) =>
      setPalette({ seedColor, accentColor, preservePrimaryChroma }),
  }),
);

export const SoundProvider = createPrefProvider(
  "sound",
  SoundContext,
  setSoundPreference,
  (sound, setSound) => ({ sound, setSound }),
);

export const HapticsProvider = createPrefProvider(
  "haptics",
  HapticsContext,
  setHapticsPreference,
  (haptics, setHaptics) => ({ haptics, setHaptics }),
);

export function SeedColorPreviewProvider({ children }: { children: ReactNode }) {
  const [previewColor, setPreviewColor] = useState<string | undefined>();
  return (
    <SeedColorPreviewContext value={{ previewColor, setPreviewColor }}>
      {children}
    </SeedColorPreviewContext>
  );
}
