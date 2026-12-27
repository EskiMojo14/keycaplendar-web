import { showSnackbar, snackbarDismissed } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

interface CopyTextMessages {
  copied: string;
  error: string;
}

/** Shared by every copy control, as each copy replaces what any of them put on the clipboard. */
let latestOutcomeId: string | undefined;

/**
 * Copies text to the clipboard, reporting the outcome in a snackbar that replaces the previous
 * copy's.
 */
export function useCopyText() {
  const dispatch = useAppDispatch();

  function showOutcome(options: Parameters<typeof showSnackbar>[0]) {
    if (latestOutcomeId) dispatch(snackbarDismissed(latestOutcomeId));
    latestOutcomeId = dispatch(showSnackbar(options));
  }

  return async function copyText(text: string, messages: CopyTextMessages) {
    try {
      await navigator.clipboard.writeText(text);
      showOutcome(messages.copied);
    } catch (error) {
      console.error("Could not copy to the clipboard.", error);
      showOutcome({ message: messages.error, sound: "error" });
    }
  };
}
