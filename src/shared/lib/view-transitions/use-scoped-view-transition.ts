import { useCallback, useEffect, useRef } from "react";

interface ScopedViewTransitionOptions {
  /** The element whose contents change. Nothing outside it is captured. */
  scope: HTMLElement | null;
  types: Array<string>;
  /** Applies the change to the DOM synchronously. It doesn't run if another change supersedes it. */
  update: () => void;
  /** Runs once the animations have been created. */
  onReady?: (transition: ViewTransition) => void;
}

/**
 * Runs one element-scoped view transition at a time, so that the latest change always wins.
 *
 * Call `supersede` for every new change, even one that won't animate: a skipped transition still
 * runs its update, which would otherwise replace newer contents. `start` returns `false` when the
 * change can't animate, leaving the caller to apply it directly.
 */
export function useScopedViewTransition(name: string) {
  const current = useRef<ViewTransition | null>(null);

  const supersede = useCallback(() => {
    const previous = current.current;
    current.current = null;
    previous?.skipTransition();
  }, []);

  useEffect(() => supersede, [supersede]);

  const start = useCallback(
    ({ scope, types, update, onReady }: ScopedViewTransitionOptions) => {
      supersede();
      if (!scope?.startViewTransition || matchMedia("(prefers-reduced-motion: reduce)").matches) {
        return false;
      }

      const transition = scope.startViewTransition({
        types,
        // The browser runs this after `startViewTransition` returns, once `current` is set.
        update: () => {
          if (current.current === transition) update();
        },
      });
      current.current = transition;

      void transition.ready.then(
        () => onReady?.(transition),
        (error: unknown) => {
          if (!(error instanceof DOMException && error.name === "AbortError")) {
            console.error(`${name} view transition could not start.`, error);
          }
        },
      );
      const clear = () => {
        if (current.current === transition) current.current = null;
      };
      void Promise.all([transition.updateCallbackDone, transition.finished]).then(
        clear,
        (error: unknown) => {
          console.error(`${name} view transition update failed.`, error);
          clear();
        },
      );
      return true;
    },
    [name, supersede],
  );

  return { start, supersede };
}
