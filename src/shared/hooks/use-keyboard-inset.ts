import { radEventListeners } from "rad-event-listeners";
import { useEffect } from "react";

/** Distance from the layout viewport's bottom edge to the visible area's, in pixels. */
const keyboardInsetProperty = "--keyboard-inset-block-end";

/**
 * Sets {@link keyboardInsetProperty} on the document element while mounted, so
 * fixed bottom elements can stay above an on-screen keyboard.
 *
 * Browsers supporting `interactive-widget=resizes-content` shrink the layout
 * viewport instead, leaving the inset at zero. Others, such as Safari, overlay
 * the keyboard on the layout viewport and only shrink the visual viewport.
 */
export function useKeyboardInset() {
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return undefined;
    const root = document.documentElement;
    const update = () => {
      const inset = Math.max(0, root.clientHeight - viewport.height - viewport.offsetTop);
      root.style.setProperty(keyboardInsetProperty, `${inset}px`);
    };
    update();
    const unsubscribe = radEventListeners(viewport, { resize: update, scroll: update });
    return () => {
      unsubscribe();
      root.style.removeProperty(keyboardInsetProperty);
    };
  }, []);
}
