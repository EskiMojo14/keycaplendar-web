import { WebHaptics } from "web-haptics";
import type { HapticInput } from "web-haptics";

// Each instance appends its own hidden switch fallback where the Vibration API is unavailable.
const haptics = new WebHaptics();

export function triggerHaptic(input: HapticInput) {
  void haptics.trigger(input);
}
