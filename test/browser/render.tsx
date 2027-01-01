import { QueryClientProvider } from "@tanstack/react-query";
import type { QueryClient } from "@tanstack/react-query";
import { createMemoryHistory, RouterContextProvider } from "@tanstack/react-router";
import type { RouterHistory } from "@tanstack/react-router";
import { Fragment, useEffect, useState } from "react";
import type { ReactElement, ReactNode } from "react";
import { Provider } from "react-redux";
import { render } from "vitest-browser-react";
import type { RenderOptions } from "vitest-browser-react";

import { getRouter } from "#/router";
import { ConfirmProvider } from "#/shared/components/confirm";
import {
  ColorStyleContext,
  ContrastContext,
  DensityContext,
  HapticsContext,
  SeedColorContext,
  SeedColorPreviewContext,
  SoundContext,
  ThemeContext,
} from "#/shared/components/prefs/context";
import {
  colorStylePreference,
  contrastPreference,
  densityPreference,
  hapticsPreference,
  seedColorPreference,
  soundPreference,
  themePreference,
} from "#/shared/constants/preferences";
import type {
  ColorStylePreference,
  ContrastPreference,
  DensityPreference,
  ThemePreference,
} from "#/shared/constants/preferences";
import { makeQueryClient } from "#/shared/lib/query";
import { makeStore } from "#/shared/store";
import type { AppStore, PreloadedState } from "#/shared/store";

interface TestPreferences {
  theme: ThemePreference;
  contrast: ContrastPreference;
  colorStyle: ColorStylePreference;
  density: DensityPreference;
  seedColor: string | null;
  sound: boolean;
  haptics: boolean;
}

export interface RenderWithProvidersOptions extends RenderOptions {
  preferences?: Partial<TestPreferences> | false;
  syncPreferencesToDocument?: boolean;
  queryClient?: QueryClient;
  store?: AppStore;
  preloadedState?: PreloadedState;
  history?: RouterHistory;
  historyOpts?: Parameters<typeof createMemoryHistory>[0];
  router?: ReturnType<typeof getRouter>;
}

interface PreferenceProvidersProps {
  initialPreferences: Partial<TestPreferences>;
  syncToDocument: boolean;
  children: ReactNode;
}

function PreferenceProviders({
  initialPreferences,
  syncToDocument,
  children,
}: PreferenceProvidersProps) {
  const [theme, setTheme] = useState(initialPreferences.theme ?? themePreference.defaultValue);
  const [contrast, setContrast] = useState(
    initialPreferences.contrast ?? contrastPreference.defaultValue,
  );
  const [colorStyle, setColorStyle] = useState(
    initialPreferences.colorStyle ?? colorStylePreference.defaultValue,
  );
  const [density, setDensity] = useState(
    initialPreferences.density ?? densityPreference.defaultValue,
  );
  const [seedColor, setSeedColor] = useState(
    initialPreferences.seedColor ?? seedColorPreference.defaultValue,
  );
  const [sound, setSound] = useState(initialPreferences.sound ?? soundPreference.defaultValue);
  const [haptics, setHaptics] = useState(
    initialPreferences.haptics ?? hapticsPreference.defaultValue,
  );
  const [previewColor, setPreviewColor] = useState<string | undefined>();

  useEffect(() => {
    if (!syncToDocument) return undefined;
    const { dataset } = document.documentElement;
    const previous = { theme: dataset.theme, contrast: dataset.contrast, density: dataset.density };
    Object.assign(dataset, { theme, contrast, density });
    return () => {
      for (const [key, value] of Object.entries(previous)) {
        if (value === undefined) delete dataset[key];
        else dataset[key] = value;
      }
    };
  }, [syncToDocument, theme, contrast, density]);

  return (
    <ThemeContext value={{ theme, setTheme }}>
      <ContrastContext value={{ contrast, setContrast }}>
        <ColorStyleContext value={{ colorStyle, setColorStyle }}>
          <DensityContext value={{ density, setDensity }}>
            <SeedColorContext value={{ seedColor, setSeedColor }}>
              <SeedColorPreviewContext value={{ previewColor, setPreviewColor }}>
                <SoundContext value={{ sound, setSound }}>
                  <HapticsContext value={{ haptics, setHaptics }}>{children}</HapticsContext>
                </SoundContext>
              </SeedColorPreviewContext>
            </SeedColorContext>
          </DensityContext>
        </ColorStyleContext>
      </ContrastContext>
    </ThemeContext>
  );
}

export async function renderWithProviders(
  ui: ReactElement,
  {
    queryClient: providedQueryClient,
    store: providedStore,
    preloadedState,
    history: providedHistory,
    historyOpts,
    router: providedRouter,
    preferences = {},
    syncPreferencesToDocument = false,
    wrapper: Wrapper = Fragment,
    ...options
  }: RenderWithProvidersOptions = {},
) {
  if (providedStore && preloadedState) {
    throw new Error("Provide either a store or preloaded state, not both.");
  }
  if (providedHistory && historyOpts) {
    throw new Error("Provide either a history or history options, not both.");
  }
  if (preferences === false && syncPreferencesToDocument) {
    throw new Error("Document preference synchronisation requires test preference providers.");
  }
  if (
    providedRouter &&
    ((providedQueryClient && providedQueryClient !== providedRouter.options.context.queryClient) ||
      (providedStore && providedStore !== providedRouter.options.context.store) ||
      preloadedState ||
      (providedHistory && providedHistory !== providedRouter.history) ||
      historyOpts)
  ) {
    throw new Error("A provided router must use the same store, query client and history.");
  }

  const queryClient =
    providedQueryClient ?? providedRouter?.options.context.queryClient ?? makeQueryClient();
  const store = providedStore ?? providedRouter?.options.context.store ?? makeStore(preloadedState);
  const history = providedHistory ?? providedRouter?.history ?? createMemoryHistory(historyOpts);
  const router = providedRouter ?? getRouter({ history, queryClient, store });

  const result = await render(ui, {
    ...options,
    wrapper({ children }) {
      const content = <Wrapper>{children}</Wrapper>;
      return (
        <RouterContextProvider router={router}>
          <Provider store={store}>
            <QueryClientProvider client={queryClient}>
              <ConfirmProvider>
                {preferences === false ? (
                  content
                ) : (
                  <PreferenceProviders
                    initialPreferences={preferences}
                    syncToDocument={syncPreferencesToDocument}
                  >
                    {content}
                  </PreferenceProviders>
                )}
              </ConfirmProvider>
            </QueryClientProvider>
          </Provider>
        </RouterContextProvider>
      );
    },
  });

  return { ...result, queryClient, store, history, router };
}
