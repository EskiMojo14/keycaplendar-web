import * as path from "node:path";
import * as nodeUrl from "node:url";

import contentCollections from "@content-collections/vite";
import eslintPluginE18e from "@e18e/eslint-plugin";
import mdx from "@mdx-js/rollup";
import netlify from "@netlify/vite-plugin-tanstack-start";
import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { devtools } from "@tanstack/devtools-vite";
import eslintPluginQuery from "@tanstack/eslint-plugin-query";
import eslintPluginRouter from "@tanstack/eslint-plugin-router";
import { tanstackStart } from "@tanstack/react-start/plugin/vite";
import viteReact from "@vitejs/plugin-react";
import { msw } from "msw/vite";
import remarkFrontmatter from "remark-frontmatter";
import remarkGfm from "remark-gfm";
import svgr from "vite-plugin-svgr";
import { defineConfig, lazyPlugins } from "vite-plus";
import { playwright } from "vite-plus/test/browser-playwright";
import { configDefaults } from "vite-plus/test/config";

import { cssConfig } from "./config/css.config";
import fmtConfig from "./config/fmt.config";
import serverFnRegistry from "./vite/server-fn-registry";
import materialSymbols from "./vite/symbols";

const dirname =
  typeof __dirname !== "undefined"
    ? __dirname
    : path.dirname(nodeUrl.fileURLToPath(import.meta.url));

// Vitest does not read .gitignore. Relative to the root, so a worktree still finds its own tests.
const nestedWorktrees = ".claude/worktrees/**";

export const nodeTestConfig = {
  name: "node",
  include: ["**/*.node.test.ts"],
  setupFiles: ["./test/node/setup.ts"],
};

const updatesMdx = path.join(dirname, "src/routes/updates/-content/*.mdx");

const supabaseImportRestrictions = {
  patterns: [
    {
      group: ["**/supabase.gen", "**/supabase.gen.*"],
      message: "Import Supabase types from #types/supabase instead of the generated module.",
    },
  ],
};

const nodeBuiltinSpecifierPattern = /^node:/;

const sharedImportRestrictions = {
  ...supabaseImportRestrictions,
  paths: [
    {
      name: "react-redux",
      importNames: ["useDispatch", "useSelector", "useStore"],
      message: "Import typed Redux hooks from #/shared/store/hooks.",
    },
  ],
};

// More info at: https://storybook.js.org/docs/next/writing-tests/integrations/vitest-addon
const config = defineConfig(({ command }) => ({
  staged: {
    "*": "vp check --fix",
  },
  fmt: fmtConfig,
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
      "no-duplicate-imports": ["error", { allowSeparateTypeImports: true }],
      "no-restricted-imports": ["error", sharedImportRestrictions],
      "unicorn/prefer-node-protocol": "error",
      "react/react-in-jsx-scope": "off",
      "react/rules-of-hooks": "error",
      "project/no-browser-style-assertions": "error",
      "project/no-direct-runtime-env": "error",
      "project/no-hardcoded-ui-copy": "warn",
      "project/prefer-directory-imports": "error",
      "project/prefer-node-namespace-imports": "error",
      "project/prefer-promise-all-keyed": "warn",
      "project/prefer-promise-with-resolvers": "error",
      "project/prefer-rad-event-listeners": "error",
      "project/prefer-shared-intl": "error",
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
          "@tanstack/query/prefer-query-options": "error",
          "no-restricted-imports": [
            "error",
            {
              paths: sharedImportRestrictions.paths,
              patterns: [
                ...supabaseImportRestrictions.patterns,
                {
                  // TanStack sidecar files and folders use a leading dash, not route exports.
                  group: ["**/routes/**", "!**/routes/**/-*", "!**/routes/**/-*/**"],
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
          "no-restricted-imports": ["error", sharedImportRestrictions],
        },
      },
      {
        files: ["src/shared/store/hooks.ts"],
        rules: { "no-restricted-imports": ["error", supabaseImportRestrictions] },
      },
      {
        files: ["**/*.{browser,e2e}.test.{ts,tsx}"],
        rules: {
          "no-restricted-imports": [
            "error",
            {
              ...supabaseImportRestrictions,
              paths: [
                ...sharedImportRestrictions.paths,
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
      {
        files: [
          "**/*.{browser,node,e2e}.test.{ts,tsx}",
          "**/*.stories.tsx",
          "**/*.e2e.model.ts",
          "e2e/**",
          "test/**",
        ],
        // msw is a development dependency, so only test support code can use its delay.
        rules: { "project/prefer-promise-with-resolvers": ["error", { preferDelay: true }] },
      },
      {
        // The pickers own their formats, which follow pickerLocale.
        files: ["src/shared/components/date-time-pickers/**"],
        rules: { "project/prefer-shared-intl": "off" },
      },
      {
        files: ["types/supabase.ts"],
        rules: { "no-restricted-imports": "off" },
      },
      {
        files: ["lint/**/*.js"],
        rules: { "project/prefer-directory-imports": "off" },
      },
    ],
  },
  optimizeDeps: {
    // Avoid dependency-discovery reloads while form and data-fetching stories are running.
    include: [
      "@formisch/react",
      "@supabase/supabase-js",
      "@tanstack/react-query",
      "@tanstack/react-table",
    ],
  },
  resolve: {
    tsconfigPaths: true,
  },
  ssr:
    command === "build"
      ? {
          // Bundle dependencies so a cold server function loads a few chunks rather
          // than hundreds of files. sharp loads a native library, so it stays external.
          // The dev server keeps them external: its module runner cannot evaluate CommonJS.
          noExternal: true,
          external: ["sharp"],
        }
      : { noExternal: ["@kyralabs/m3e-elements"] },
  plugins: lazyPlugins(() => [
    devtools({ consolePiping: { enabled: !process.env.E2E } }),
    msw(),
    ...materialSymbols({
      knownSymbolsModule: nodeUrl.fileURLToPath(
        new URL("./vite/known-symbols.ts", import.meta.url),
      ),
    }),
    process.env.VITEST !== "true" && process.env.STORYBOOK !== "true" && netlify(),
    process.env.STORYBOOK !== "true" &&
      tanstackStart({
        importProtection: {
          client: {
            specifiers: [
              nodeBuiltinSpecifierPattern,
              "firebase-admin",
              "firebase-admin/**",
              "pg",
              "pg/**",
              "sharp",
              "sharp/**",
              "supabase",
              "supabase/**",
            ],
          },
        },
        router: {
          routeFileIgnorePattern: "\\.(e2e|browser|node)\\.(test|model|spec)\\.[jt]sx?$",
        },
      }),
    process.env.VITEST !== "true" &&
      process.env.STORYBOOK !== "true" &&
      serverFnRegistry(new URL("./e2e/fixtures/server-fns.gen.ts", import.meta.url)),
    process.env.VITEST !== "true" &&
      contentCollections({ configPath: "config/content-collections.ts" }),
    // Storybook compiles its own docs MDX, so this only handles the application's.
    {
      enforce: "pre",
      ...mdx({ include: updatesMdx, remarkPlugins: [remarkFrontmatter, remarkGfm] }),
    },
    svgr(),
    viteReact({ compiler: true }),
  ]),
  css: cssConfig,
  test: {
    exclude: [...configDefaults.exclude, nestedWorktrees],
    projects: [
      {
        extends: true,
        test: {
          ...nodeTestConfig,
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
      {
        extends: true,
        test: {
          name: "typecheck",
          include: ["**/*.test-d.ts", "**/*.test-d.tsx"],
          typecheck: {
            enabled: true,
            only: true,
            exclude: [...configDefaults.typecheck.exclude, nestedWorktrees],
          },
        },
      },
    ],
  },
}));

export default config;
