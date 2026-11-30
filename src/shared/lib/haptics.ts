import type { MouseEvent } from "react";
import { WebHaptics } from "web-haptics";
import type { HapticInput } from "web-haptics";

// Each instance appends its own hidden switch fallback where the Vibration API is unavailable.
const haptics = new WebHaptics();

export function triggerHaptic(input: HapticInput) {
  void haptics.trigger(input);
}

/** Signals a selection when a link click will navigate the current page to a new destination. */
export function triggerLinkSelectionHaptic(event: MouseEvent<HTMLAnchorElement>) {
  const link = event.currentTarget;
  if (
    event.button !== 0 ||
    event.altKey ||
    event.ctrlKey ||
    event.metaKey ||
    event.shiftKey ||
    link.getAttribute("aria-current") === "page" ||
    (link.target !== "" && link.target !== "_self")
  )
    return;
  triggerHaptic("selection");
}
