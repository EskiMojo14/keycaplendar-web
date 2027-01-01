import addonA11y from "@storybook/addon-a11y";
import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/tanstack-react";
import addonMsw from "msw-storybook-addon";
import { useLayoutEffect, useState } from "react";
import type { ReactNode } from "react";
import { useGlobals } from "storybook/preview-api";
import { configure } from "storybook/test";
import { themes } from "storybook/theming";
import * as v from "valibot";
import { network } from "virtual:msw";

import { colourLabels } from "#/shared/components/color-picker/copy";
import {
  ThemeContext,
  ContrastContext,
  ColorStyleContext,
  DensityContext,
  SeedColorContext,
  SoundContext,
  HapticsContext,
  ViewContext,
  useTheme,
  useContrast,
  useColorStyle,
  useDensity,
  useSeedColor,
} from "#/shared/components/prefs/context";
import * as preferenceCopy from "#/shared/components/prefs/copy";
import { sitePalette } from "#/shared/components/prefs/site-palette";
import { extendedColorSeed } from "#/shared/constants/colors";
import {
  themePreference,
  contrastPreference,
  colorStylePreference,
  densityPreference,
  seedColorPreference,
  type ColorStylePreference,
  type ViewPreference,
} from "#/shared/constants/preferences";
import { loadBrowserPolyfills } from "#/shared/lib/browser-polyfills";
import { hexToHarmonizedColorStylesheet } from "#/shared/lib/palette/harmonized-color-stylesheet";
import { hexToPaletteStylesheet, paletteAttribute } from "#/shared/lib/palette/palette-stylesheet";
import { unsafeKeys } from "#/utils";
import { bypassLocalRequests, devAppUrls, enableMsw } from "#test/common/msw";

import "../src/shared/styles/index.css";

// Mocked responses can take over a second, the default, when the whole suite runs in CI.
configure({ asyncUtilTimeout: 5000 });

type PreviewGlobalsProps = {
  direction: string;
  children: ReactNode;
};

function useSitePalette(seedColor: string | null, style: ColorStylePreference) {
  useLayoutEffect(() => {
    const palette = sitePalette({ seedColor, colorStyle: style });
    if (!palette) return undefined;
    const hex = palette.primary.slice(1);
    const { body } = document;
    const previousPalette = body.getAttribute(paletteAttribute);
    const element = document.createElement("style");
    element.textContent = `${hexToPaletteStylesheet(hex, { tertiaryHex: palette.accent?.slice(1), style })}\n${hexToHarmonizedColorStylesheet(hex, { style })}`;
    document.head.append(element);
    body.setAttribute(paletteAttribute, palette.selector);

    return () => {
      element.remove();
      if (previousPalette === null) body.removeAttribute(paletteAttribute);
      else body.setAttribute(paletteAttribute, previousPalette);
    };
  }, [seedColor, style]);
}

function PreviewGlobals({ direction, children }: PreviewGlobalsProps) {
  const { theme } = useTheme();
  const { contrast } = useContrast();
  const { density } = useDensity();
  const { seedColor } = useSeedColor();
  const { colorStyle } = useColorStyle();
  useSitePalette(seedColor, colorStyle);
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previousTheme = root.getAttribute("data-theme");
    const previousContrast = root.getAttribute("data-contrast");
    const previousDensity = root.getAttribute("data-density");
    const previousDirection = root.getAttribute("dir");

    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    if (contrast === "system") root.removeAttribute("data-contrast");
    else root.setAttribute("data-contrast", contrast);
    root.setAttribute("data-density", density);
    root.setAttribute("dir", direction);

    return () => {
      if (previousTheme === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", previousTheme);
      if (previousContrast === null) root.removeAttribute("data-contrast");
      else root.setAttribute("data-contrast", previousContrast);
      if (previousDensity === null) root.removeAttribute("data-density");
      else root.setAttribute("data-density", previousDensity);
      if (previousDirection === null) root.removeAttribute("dir");
      else root.setAttribute("dir", previousDirection);
    };
  }, [theme, contrast, density, direction]);

  return children;
}

export default definePreview({
  addons: [
    addonMsw(async () => {
      network.configure({
        onUnhandledFrame: bypassLocalRequests([...devAppUrls, location.href]),
      });
      await enableMsw();
      return network;
    }),
    addonDocs(),
    addonA11y(),
  ],
  beforeAll: loadBrowserPolyfills,
  beforeEach: async () => {
    // Nothing has requested the icon font before the first story renders, so `ready` alone doesn't
    // wait for it. Without it, accessibility checks read icon names as visible text.
    // A failed load, such as when offline, shouldn't stop stories rendering.
    await document.fonts.load('24px "Material Symbols Rounded"').catch(() => {});
    await document.fonts.ready;
  },
  globalTypes: {
    theme: {
      description: "Color scheme",
      toolbar: {
        title: "Theme",
        icon: "paintbrush",
        items: [
          { value: "system", title: "System theme" },
          { value: "light", title: "Light" },
          { value: "dark", title: "Dark" },
        ],
        dynamicTitle: true,
      },
    },
    contrast: {
      description: "Color contrast",
      toolbar: {
        title: "Contrast",
        icon: "contrast",
        items: [
          { value: "system", title: "System contrast" },
          { value: "standard", title: "Standard" },
          { value: "medium", title: "Medium" },
          { value: "high", title: "High" },
        ],
        dynamicTitle: true,
      },
    },
    colourStyle: {
      description: "Material colour style",
      toolbar: {
        title: "Colour style",
        icon: "paintbrush",
        items: unsafeKeys(preferenceCopy.colorStyle.options).map((value) => ({
          value,
          title: preferenceCopy.colorStyle.options[value].label,
        })),
        dynamicTitle: true,
      },
    },
    density: {
      description: "Component density",
      toolbar: {
        title: "Density",
        icon: "component",
        items: [
          { value: "small", title: "Small (-2)" },
          { value: "medium", title: "Medium (default)" },
          { value: "large", title: "Large (+2)" },
        ],
        dynamicTitle: true,
      },
    },
    sound: {
      description: "Interaction sounds",
      toolbar: {
        title: "Sound",
        icon: "speaker",
        items: [
          { value: "on", title: "Sound on" },
          { value: "off", title: "Sound off" },
        ],
        dynamicTitle: true,
      },
    },
    haptics: {
      description: "Interaction haptics",
      toolbar: {
        title: "Haptics",
        icon: "mobile",
        items: [
          { value: "on", title: "Haptics on" },
          { value: "off", title: "Haptics off" },
        ],
        dynamicTitle: true,
      },
    },
    seedColour: {
      description: "Material palette seed colour",
      toolbar: {
        title: "Seed colour",
        icon: "paintbrushalt",
        items: [
          { type: "reset", title: "Default palette" },
          ...unsafeKeys(colourLabels).map((colour) => {
            const hex = extendedColorSeed(colour);
            return { value: hex, title: colourLabels[colour], right: hex };
          }),
        ],
        dynamicTitle: true,
      },
    },
    direction: {
      description: "Text direction",
      toolbar: {
        title: "Direction",
        icon: "globe",
        items: [
          { value: "ltr", title: "Left to right (LTR)" },
          { value: "rtl", title: "Right to left (RTL)" },
        ],
        dynamicTitle: true,
      },
    },
  },
  initialGlobals: {
    theme: "system",
    contrast: "system",
    colourStyle: "tonal",
    density: "medium",
    sound: "on",
    haptics: "on",
    direction: "ltr",
  },
  decorators: [
    (Story) => {
      const [globals, updateGlobals] = useGlobals();
      const [view, setView] = useState<ViewPreference>("card");
      const theme = v.parse(themePreference.schema, globals.theme);
      const contrast = v.parse(contrastPreference.schema, globals.contrast);
      const colorStyle = v.parse(colorStylePreference.schema, globals.colourStyle);
      const density = v.parse(densityPreference.schema, globals.density);
      const seedColorResult = v.safeParse(seedColorPreference.schema, globals.seedColour ?? null);
      const seedColor = seedColorResult.success ? seedColorResult.output : null;
      const sound = globals.sound !== "off";
      const haptics = globals.haptics !== "off";
      return (
        <ThemeContext value={{ theme, setTheme: (value) => updateGlobals({ theme: value }) }}>
          <ContrastContext
            value={{ contrast, setContrast: (value) => updateGlobals({ contrast: value }) }}
          >
            <ColorStyleContext
              value={{
                colorStyle,
                setColorStyle: (value) => updateGlobals({ colourStyle: value }),
              }}
            >
              <DensityContext
                value={{ density, setDensity: (value) => updateGlobals({ density: value }) }}
              >
                <SeedColorContext
                  value={{
                    seedColor,
                    setSeedColor: (value) => updateGlobals({ seedColour: value ?? undefined }),
                  }}
                >
                  <SoundContext
                    value={{
                      sound,
                      setSound: (value) => updateGlobals({ sound: value ? "on" : "off" }),
                    }}
                  >
                    <HapticsContext
                      value={{
                        haptics,
                        setHaptics: (value) => updateGlobals({ haptics: value ? "on" : "off" }),
                      }}
                    >
                      <ViewContext value={{ view, setView }}>
                        <PreviewGlobals direction={globals.direction}>
                          <Story />
                        </PreviewGlobals>
                      </ViewContext>
                    </HapticsContext>
                  </SoundContext>
                </SeedColorContext>
              </DensityContext>
            </ColorStyleContext>
          </ContrastContext>
        </ThemeContext>
      );
    },
  ],
  parameters: {
    layout: "centered",

    docs: { theme: themes.normal },

    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: "todo",
    },
  },
});
