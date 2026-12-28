import type { AllowWarnDeny } from "vite-plus/lint";
import type { Plugin, Rule } from "vite-plus/lint/plugins";

type ProjectRules = {
  "no-browser-style-assertions": Rule;
  "no-direct-runtime-env": Rule;
  "no-hardcoded-ui-copy": Rule;
  "prefer-rad-event-listeners": Rule;
  "prefer-directory-imports": Rule;
  "prefer-node-namespace-imports": Rule;
  "prefer-promise-all-keyed": Rule;
  "prefer-promise-with-resolvers": Rule;
  "prefer-shared-intl": Rule;
};

export type PreferPromiseWithResolversOptions = {
  /** Recommend `delay` from msw for a Promise that only starts `setTimeout`. */
  preferDelay?: boolean;
};

// Type the options of project rules that take them in `lint.rules`.
declare module "vite-plus/lint" {
  interface DummyRuleMap {
    "project/prefer-promise-with-resolvers"?:
      | AllowWarnDeny
      | [AllowWarnDeny]
      | [AllowWarnDeny, PreferPromiseWithResolversOptions];
  }
}

declare const project: Omit<Plugin, "rules"> & { rules: ProjectRules };

export default project;
