import path from "node:path";
import { fileURLToPath } from "node:url";

import eslintPluginE18e from "@e18e/eslint-plugin";
import netlify from "@netlify/vite-plugin-tanstack-start";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { devtools } from "@tanstack/devtools-vite";
import eslintPluginQuery from "@tanstack/eslint-plugin-query";
import eslintPluginRouter from "@tanstack/eslint-plugin-router";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import svgr from "vite-plugin-svgr";
import { defineConfig, lazyPlugins } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";

import { cssConfig } from "./config/css.config.ts";
import materialSymbols from "./vite/symbols.ts";

const dirname =
  typeof __dirname !== "undefined" ? __dirname : path.dirname(fileURLToPath(import.meta.url));

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
const config = defineConfig({
  staged: {
    "*": "vp check --fix",
  },
  fmt: {
    ignorePatterns: [".agents/**", "**/*.gen.*"],
    sortImports: true,
    sortPackageJson: true,
  },
  lint: {
    ignorePatterns: [".agents/**", "**/*.gen.*"],
    plugins: ["eslint", "typescript", "unicorn", "oxc", "react", "jsx-a11y", "import"],
    jsPlugins: [
      { name: "vite-plus", specifier: "vite-plus/oxlint-plugin" },
      { name: "e18e", specifier: "@e18e/eslint-plugin" },
      { name: "@tanstack/router", specifier: "@tanstack/eslint-plugin-router" },
      { name: "@tanstack/query", specifier: "@tanstack/eslint-plugin-query" },
      { name: "no-relative", specifier: "eslint-plugin-no-relative-import-paths" },
      { name: "project", specifier: "./lint/project-plugin.js" },
    ],
    settings: {
      vitest: { typecheck: true },
    },
    categories: {
      correctness: "error",
      suspicious: "warn",
    },
    rules: {
      ...eslintPluginE18e.configs.recommended.rules,
      "vite-plus/prefer-vite-plus-imports": "error",
      "import/first": "error",
      "import/no-unassigned-import": "off",
      "typescript/array-type": ["error", { default: "generic" }],
      "typescript/consistent-type-imports": "error",
      "typescript/no-deprecated": "error",
      "react/react-in-jsx-scope": "off",
      "react/rules-of-hooks": "error",
      "project/no-browser-style-assertions": "error",
      "project/no-direct-runtime-env": "error",
      "project/no-hardcoded-ui-copy": "warn",
      "project/prefer-rad-event-listeners": "error",
      "jsx-a11y/label-has-associated-control": [
        "warn",
        {
          controlComponents: ["Checkbox", "Radio", "RadioButton", "Switch"],
          labelComponents: ["label", "ListItemLabel"],
        },
      ],
    },
    options: { typeAware: true, typeCheck: true, reportUnusedDisableDirectives: "error" },
    overrides: [
      {
        files: ["**/*.{browser,node}.test.{ts,tsx}"],
        plugins: ["vitest"],
        rules: {
          "vitest/no-standalone-expect": [
            "error",
            { additionalTestBlockFunctions: ["it", "test"] },
          ],
          "vitest/no-focused-tests": "error",
          "vitest/no-disabled-tests": "warn",
        },
      },
      {
        files: ["**/*.{browser,node,e2e}.test.{ts,tsx}", "**/*.stories.tsx"],
        // Keep performance micro-optimizations from obscuring test and story intent.
        rules: {
          "e18e/prefer-array-from-map": "off",
          "e18e/prefer-static-regex": "off",
        },
      },
      {
        files: ["src/**/*.{ts,tsx}"],
        rules: {
          "import/no-unassigned-import": "error",
          "react/only-export-components": [
            "error",
            {
              allowConstantExport: true,
              allowExportNames: ["Route"],
              customHOCs: ["createLink", "createPrefProvider", "withTooltip"],
            },
          ],
          ...eslintPluginRouter.configs.recommended.rules,
          ...eslintPluginQuery.configs.recommended.rules,
          "@tanstack/query/exhaustive-deps": "off",
          "@tanstack/query/prefer-query-options": "error",
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "react-redux",
                  importNames: ["useDispatch", "useSelector", "useStore"],
                  message: "Import typed Redux hooks from #/shared/store/hooks.",
                },
              ],
              patterns: [
                {
                  group: ["**/routes/**"],
                  importNames: ["Route"],
                  allowTypeImports: true,
                  message: "Use getRouteApi instead of importing a Route object.",
                },
              ],
            },
          ],
          "no-relative/no-relative-import-paths": [
            "error",
            { allowSameFolder: true, rootDir: "src", prefix: "#" },
          ],
        },
      },
      {
        files: ["src/**/*.{browser,node,e2e}.test.{ts,tsx}", "src/**/*.stories.tsx"],
        rules: {
          "import/no-unassigned-import": "off",
          "no-restricted-imports": "off",
        },
      },
      {
        files: ["src/shared/store/hooks.ts"],
        rules: { "no-restricted-imports": "off" },
      },
      {
        files: ["**/*.{browser,e2e}.test.{ts,tsx}"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              paths: [
                {
                  name: "vitest-browser-react",
                  message: "Use the shared browser test setup and page.render().",
                },
                {
                  name: "react-dom/client",
                  importNames: ["createRoot"],
                  message: "Use the shared browser test setup and page.render().",
                },
              ],
            },
          ],
        },
      },
    ],
  },
  resolve: {
    tsconfigPaths: true,
  },
  optimizeDeps: {
    include: [
      "@supabase/ssr",
      "@supabase/supabase-js",
      "@internationalized/date",
      "react-aria/Collection",
      "react-aria/CollectionBuilder",
      "react-aria/FocusScope",
      "react-aria/I18nProvider",
      "react-aria/ListKeyboardDelegate",
      "react-aria/mergeProps",
      "react-aria/useButton",
      "react-aria/useCalendar",
      "react-aria/useCollator",
      "react-aria/useComboBox",
      "react-aria/useFilter",
      "react-aria/useFocusVisible",
      "react-aria/useListBox",
      "react-aria/useOverlay",
      "react-stately/Item",
      "react-stately/useCalendarState",
      "react-stately/useComboBoxState",
      "react-stately/useListState",
    ],
  },
  plugins: lazyPlugins(() => [
    devtools({ consolePiping: { enabled: !process.env.E2E } }),
    ...materialSymbols({
      knownSymbolsModule: fileURLToPath(new URL("./vite/known-symbols.ts", import.meta.url)),
    }),
    !process.env.VITEST && !process.env.STORYBOOK && netlify(),
    tanstackStart({
      router: {
        routeFileIgnorePattern: "\\.(e2e|browser|node)\\.(test|model|spec)\\.[jt]sx?$",
      },
    }),
    svgr(),
    viteReact(),
  ]),
  css: cssConfig,
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "node",
          include: ["**/*.node.test.ts"],
        },
      },
      {
        extends: true,
        optimizeDeps: {
          include: ["react-dom/server"],
        },
        test: {
          name: "browser",
          include: ["**/*.browser.test.{ts,tsx}"],
          setupFiles: ["./test/browser/setup.ts"],
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              launchOptions: {
                channel: "chromium",
              },
            }),
            instances: [
              {
                browser: "chromium",
              },
            ],
          },
        },
      },
      {
        extends: true,
        plugins: [
          // The plugin will run tests for the stories defined in your Storybook config
          // See options at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon#storybooktest
          storybookTest({
            configDir: path.join(dirname, ".storybook"),
          }),
        ],
        test: {
          name: "storybook",
          browser: {
            enabled: true,
            headless: true,
            provider: playwright({
              launchOptions: {
                channel: "chromium",
              },
            }),
            instances: [
              {
                browser: "chromium",
              },
            ],
          },
        },
      },
    ],
  },
});

export default config;
