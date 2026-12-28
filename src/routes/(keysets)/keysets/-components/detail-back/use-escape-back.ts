import { useHotkey } from "@tanstack/react-hotkeys";

import { useGoBack } from "./use-go-back";

/**
 * Goes back when Escape is pressed, unless the press closes a dialog, menu or tooltip, which the
 * hotkey library leaves alone. This is separate from `DetailBack`, which every page loads through
 * the route's static data, so that only the details page loads that library.
 */
export function useEscapeBack() {
  const goBack = useGoBack();
  useHotkey("Escape", goBack, {
    ignoreInputs: true,
    // Holding the key would otherwise go back several times.
    requireReset: true,
  });
}
