import * as nodeUrl from "node:url";

import postcssGlobalData from "@csstools/postcss-global-data";
import { Features } from "lightningcss";
import postcssAdvancedVariables from "postcss-advanced-variables";
import postcssCalc from "postcss-calc";
import postcssCustomMedia from "postcss-custom-media";
import postcssExtendRule from "postcss-extend-rule";
import postcssNested from "postcss-nested";
import type { CSSOptions } from "vite-plus";

import { postcssAlphaToRgb } from "./postcss/postcss-alpha-to-rgb";
import { postcssForegroundLightness } from "./postcss/postcss-foreground-lightness";

export const cssConfig = {
  postcss: {
    plugins: [
      postcssAdvancedVariables(),
      postcssNested(),
      postcssCalc({ selectors: true, precision: false }),
      postcssGlobalData({
        files: [
          nodeUrl.fileURLToPath(new URL("../src/shared/styles/breakpoints.css", import.meta.url)),
        ],
      }),
      postcssCustomMedia(),
      postcssExtendRule({ onUnusedExtend: "throw" }),
      postcssForegroundLightness(),
      postcssAlphaToRgb(),
    ],
  },
  // Resolve light-dark() where tokens are used, not at :root.
  lightningcss: { exclude: Features.LightDark },
} satisfies CSSOptions;
