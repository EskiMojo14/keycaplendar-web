import { trackPromise } from "./track-promise";
import type { TrackedPromise } from "./track-promise";

export interface LazyModule<T> {
  /** Loads the module, or returns the existing load, so rendering can wait for it with `use`. */
  load: () => Promise<T>;
  /**
   * Starts loading ahead of use, and resolves to whether the module loaded. A failure is forgotten,
   * so using the module tries again and reports any further failure.
   */
  preload: () => Promise<boolean>;
  /** The module, once loaded. */
  loaded: () => T | undefined;
  /** Forgets a failed load, so the next one tries again. */
  reset: () => void;
}

/**
 * Keeps a module out of the bundle that refers to it. Unlike `React.lazy`, a failed load, such as
 * after a dropped connection, can be retried without reloading the page. If a deployment has
 * replaced the file, only reloading helps, so also offer that when reporting a failure.
 */
export function lazyModule<T>(importModule: () => Promise<T>): LazyModule<T> {
  let loading: TrackedPromise<T> | undefined;

  function load() {
    // Tracked so that rendering a loaded module doesn't suspend once and flash its fallback.
    loading ??= trackPromise(importModule());
    return loading;
  }

  function reset() {
    if (loading?.status !== "fulfilled") loading = undefined;
  }

  return {
    load,
    reset,
    preload: async () => {
      try {
        await load();
        return true;
      } catch (error) {
        console.warn("Could not preload a feature.", error);
        reset();
        return false;
      }
    },
    loaded: () => (loading?.status === "fulfilled" ? loading.value : undefined),
  };
}
