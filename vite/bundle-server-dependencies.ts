import type { Plugin } from "vite-plus";

interface BundleServerDependenciesOptions {
  /** Packages to leave in `node_modules`, such as those with native binaries. */
  external: Array<string>;
}

/**
 * Bundles server dependencies into the production server build, so a cold
 * server function loads a few chunks rather than hundreds of package files.
 * The development server and tests keep Vite's default externals.
 */
export default function bundleServerDependencies({
  external,
}: BundleServerDependenciesOptions): Plugin {
  return {
    name: "bundle-server-dependencies",
    apply: "build",
    config: () => ({ ssr: { noExternal: true, external } }),
  };
}
