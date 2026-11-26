import addonDocs from "@storybook/addon-docs";
import { definePreview } from "@storybook/tanstack-react";
import { useLayoutEffect } from "react";
import type { ReactNode } from "react";
import { themes } from "storybook/theming";

import "../src/shared/styles/index.css";

function ThemeGlobals({
  theme,
  contrast,
  children,
}: {
  theme: string;
  contrast: string;
  children: ReactNode;
}) {
  useLayoutEffect(() => {
    const root = document.documentElement;
    const previousTheme = root.getAttribute("data-theme");
    const previousContrast = root.getAttribute("data-contrast");

    if (theme === "system") root.removeAttribute("data-theme");
    else root.setAttribute("data-theme", theme);
    if (contrast === "system") root.removeAttribute("data-contrast");
    else root.setAttribute("data-contrast", contrast);

    return () => {
      if (previousTheme === null) root.removeAttribute("data-theme");
      else root.setAttribute("data-theme", previousTheme);
      if (previousContrast === null) root.removeAttribute("data-contrast");
      else root.setAttribute("data-contrast", previousContrast);
    };
  }, [theme, contrast]);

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
  },
  initialGlobals: {
    theme: "system",
    contrast: "system",
  },
  decorators: [
    (Story, { globals }) => (
      <ThemeGlobals theme={globals.theme} contrast={globals.contrast}>
        <Story />
      </ThemeGlobals>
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
