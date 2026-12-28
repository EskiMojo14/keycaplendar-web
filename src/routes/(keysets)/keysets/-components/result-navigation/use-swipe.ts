import { useRef, type PointerEvent } from "react";

import { isInHorizontalScroller } from "./horizontal-scroll";

const minimumDistance = 64;
/** Browsers use swipes from the screen's edges to go back and forward. */
const edgeSize = 24;

interface SwipeStart {
  pointerId: number;
  x: number;
  y: number;
}

/** Whether something under the finger has its own use for a horizontal drag. */
function dragsHorizontally(target: Element, root: Element) {
  return (
    !!target.closest("dialog, [popover], input, textarea, select") ||
    isInHorizontalScroller(target, root)
  );
}

/**
 * Handles horizontal swipes on touch screens. The element needs `touch-action: pan-y pinch-zoom`,
 * so that the browser cancels the pointer for vertical scrolling but not for a swipe.
 */
export function useSwipe(onSwipe: (side: "left" | "right") => void) {
  const start = useRef<SwipeStart | null>(null);
  return {
    onPointerDown(event: PointerEvent<HTMLElement>) {
      start.current = null;
      const { clientX: x, clientY: y, currentTarget, target } = event;
      if (
        // A second finger isn't primary, so it also ends the swipe.
        !event.isPrimary ||
        event.pointerType !== "touch" ||
        x < edgeSize ||
        x > window.innerWidth - edgeSize ||
        // Dragging pans the page while it's zoomed in.
        (window.visualViewport?.scale ?? 1) > 1 ||
        !(target instanceof Element) ||
        dragsHorizontally(target, currentTarget)
      ) {
        return;
      }
      start.current = { pointerId: event.pointerId, x, y };
    },
    onPointerUp(event: PointerEvent<HTMLElement>) {
      const from = start.current;
      start.current = null;
      if (from?.pointerId !== event.pointerId) return;
      const x = event.clientX - from.x;
      const y = event.clientY - from.y;
      if (Math.abs(x) < minimumDistance || Math.abs(x) < Math.abs(y) * 2) return;
      // Holding first selects text instead.
      if (getSelection()?.isCollapsed === false) return;
      onSwipe(x < 0 ? "left" : "right");
    },
    onPointerCancel() {
      start.current = null;
    },
  };
}
