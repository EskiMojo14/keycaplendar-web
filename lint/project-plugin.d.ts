import type { Plugin, Rule } from "vite-plus/lint/plugins";

type ProjectRules = {
  "no-browser-style-assertions": Rule;
  "no-direct-runtime-env": Rule;
  "no-hardcoded-ui-copy": Rule;
  "prefer-rad-event-listeners": Rule;
  "prefer-directory-imports": Rule;
  "prefer-node-namespace-imports": Rule;
  "prefer-promise-with-resolvers": Rule;
};

declare const project: Omit<Plugin, "rules"> & { rules: ProjectRules };

export default project;
