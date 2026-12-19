import { radEventListeners } from "rad-event-listeners";
import { useEffect, useEffectEvent, useRef } from "react";
import type { RefObject } from "react";

type NativeFormElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

/**
 * Runs `onReset` after a native reset of the element's form completes, unless
 * a listener cancels it. The returned ref is `true` while a reset is pending,
 * so components can ignore library callbacks fired during reset dispatch.
 */
export function useNativeFormReset<TElement extends NativeFormElement>(
  ref: RefObject<TElement | null>,
  onReset: () => void,
) {
  const resetting = useRef(false);
  const restore = useEffectEvent((event: Event) => {
    if (event.defaultPrevented || event.target !== ref.current?.form) return;
    onReset();
  });

  useEffect(() => {
    const eventRoot = ref.current?.getRootNode();
    if (!eventRoot) return undefined;
    const pending = new Set<number>();
    const unsubscribe = radEventListeners(eventRoot, {
      reset: [
        (event) => {
          if (event.target !== ref.current?.form) return;
          // Suppress library reset callbacks until all listeners can cancel the native reset.
          resetting.current = true;
          const timer = window.setTimeout(() => {
            pending.delete(timer);
            restore(event);
            resetting.current = pending.size > 0;
          }, 0);
          pending.add(timer);
        },
        true,
      ],
    });
    return () => {
      unsubscribe();
      for (const timer of pending) window.clearTimeout(timer);
    };
  }, [ref]);

  return resetting;
}
