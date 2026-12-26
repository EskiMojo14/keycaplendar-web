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
  let loaded: T | undefined;
  let loading: Promise<T> | undefined;

  function start() {
    const promise: Promise<T> = importModule().then((module) => {
      loaded = module;
      // React's `use` reads these fields. Without them, a loaded module would still suspend once and
      // flash its fallback.
      void Object.assign(promise, { status: "fulfilled", value: module });
      return module;
    });
    return promise;
  }

  function load() {
    loading ??= start();
    return loading;
  }

  function reset() {
    if (loaded === undefined) loading = undefined;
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
    loaded: () => loaded,
  };
}
