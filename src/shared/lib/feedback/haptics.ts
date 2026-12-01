import { useCallback } from "react";
import { WebHaptics } from "web-haptics";
import type { HapticInput } from "web-haptics";

import { useHaptics } from "#/shared/components/prefs/context";

// Each instance appends its own hidden switch fallback where the Vibration API is unavailable.
const haptics = new WebHaptics();

export function triggerHaptic(input: HapticInput) {
  void haptics.trigger(input);
}

export type TriggerHaptic = (input: HapticInput) => void;

export function useHapticFeedback(): TriggerHaptic {
  const { haptics: enabled } = useHaptics();
  return useCallback(
    (input) => {
      if (enabled) triggerHaptic(input);
    },
    [enabled],
  );
}
