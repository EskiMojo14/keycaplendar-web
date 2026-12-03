import { radEventListeners } from "rad-event-listeners";
import { useEffect, useEffectEvent, useRef, useState } from "react";
import type { RefObject } from "react";

type NativeFormElement = HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement;

interface NativeFormValueOptions<TValue, TElement extends NativeFormElement> {
  ref: RefObject<TElement | null>;
  value: TValue | undefined;
  defaultValue: TValue;
  onValueChange?: (value: TValue) => void;
  onReset?: (value: TValue) => void;
}

export function useNativeFormValue<TValue, TElement extends NativeFormElement>({
  ref,
  value,
  defaultValue,
  onValueChange,
  onReset,
}: NativeFormValueOptions<TValue, TElement>) {
  const [uncontrolledValue, setUncontrolledValue] = useState(defaultValue);
  const controlled = value !== undefined;
  const selectedValue = controlled ? value : uncontrolledValue;
  const resetting = useNativeFormReset(ref, () => {
    const restored = controlled ? selectedValue : defaultValue;
    if (!controlled) setUncontrolledValue(restored);
    onReset?.(restored);
  });

  function setValue(next: TValue) {
    if (resetting.current) return;
    if (!controlled) setUncontrolledValue(next);
    onValueChange?.(next);
  }

  return { value: selectedValue, setValue };
}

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
