import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/tanstack-react";
import { useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { themes } from "storybook/theming";

import "../src/shared/styles/index.css";

type PreviewGlobalsProps = {
  theme: string;
  contrast: string;
  density: string;
  children: ReactNode;
};

function PreviewGlobals({ theme, contrast, density, children }: PreviewGlobalsProps) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previousTheme = root.getAttribute("data-theme");
    const previousContrast = root.getAttribute("data-contrast");
    const previousDensity = root.getAttribute("data-density");

    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    if (contrast === "system") root.removeAttribute("data-contrast");
    else root.setAttribute("data-contrast", contrast);
    root.setAttribute("data-density", density);

    return () => {
      if (previousTheme === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", previousTheme);
      if (previousContrast === null) root.removeAttribute("data-contrast");
      else root.setAttribute("data-contrast", previousContrast);
      if (previousDensity === null) root.removeAttribute("data-density");
      else root.setAttribute("data-density", previousDensity);
    };
  }, [theme, contrast, density]);

  return children;
}

export default definePreview({
  addons: [addonDocs()],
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
  },
  initialGlobals: {
    theme: "system",
    contrast: "system",
    density: "medium",
  },
  decorators: [
    (Story, { globals }) => (
      <PreviewGlobals theme={globals.theme} contrast={globals.contrast} density={globals.density}>
        <Story />
      </PreviewGlobals>
    ),
  ],
  parameters: {
    controls: {
      matchers: {
        color: /(background|color)$/i,
        date: /Date$/i,
      },
    },

    docs: { theme: themes.normal },

    a11y: {
      // 'todo' - show a11y violations in the test UI only
      // 'error' - fail CI on a11y violations
      // 'off' - skip a11y checks entirely
      test: "todo",
    },
  },
});
