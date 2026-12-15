import type { OxfmtConfig } from "vite-plus/fmt";

// Shared by vite.config.ts (for `vp fmt`) and scripts/write-formatted.ts, so generated files
// are formatted with the same options as everything else.
const config: OxfmtConfig = {
  ignorePatterns: [
    ".agent/**",
    ".agents/**",
    ".claude/**",
    ".codex/**",
    ".continue/**",
    ".cursor/**",
    ".gemini/**",
    ".opencode/**",
    ".pi/**",
    ".roo/**",
    ".windsurf/**",
    // Generated files are formatted by the script that writes them.
    "**/*.gen.*",
    // except supabase, which needs formatting after generation
    "!**/supabase.gen.ts",
    "**/skills/**",
    "public/mockServiceWorker.js",
  ],
  sortImports: true,
  sortPackageJson: true,
};

export default config;
