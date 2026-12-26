export interface LazyModule<T> {
  /** Loads the module, or returns the existing load, so rendering can wait for it with `use`. */
  load: () => Promise<T>;
  /** Starts loading ahead of use. The component that uses the module reports any failure. */
  preload: () => void;
  /** The module, once loaded. */
  loaded: () => T | undefined;
  /** Forgets a failed load, so the next one tries again. */
  reset: () => void;
}

/**
 * Keeps a module out of the bundle that refers to it. Unlike `React.lazy`, a failed load, such as
 * after a deployment replaces the file, can be retried without reloading the page.
 */
export function lazyModule<T>(importModule: () => Promise<T>): LazyModule<T> {
  let loaded: T | undefined;
  let loading: Promise<T> | undefined;

  async function start() {
    loaded = await importModule();
    return loaded;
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
    preload: () => {
      load().catch((error: unknown) => {
        console.warn("Could not preload a feature.", error);
        reset();
      });
    },
    loaded: () => loaded,
  };
}
