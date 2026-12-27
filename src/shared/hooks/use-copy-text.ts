import { showSnackbar } from "#/shared/lib/snackbar";
import { useAppDispatch } from "#/shared/store/hooks";

interface CopyTextMessages {
  copied: string;
  error: string;
}

/** Copies text to the clipboard, reporting the outcome in a snackbar. */
export function useCopyText() {
  const dispatch = useAppDispatch();

  return async function copyText(text: string, messages: CopyTextMessages) {
    try {
      await navigator.clipboard.writeText(text);
      dispatch(showSnackbar(messages.copied));
    } catch (error) {
      console.error("Could not copy to the clipboard.", error);
      dispatch(showSnackbar({ message: messages.error, sound: "error" }));
    }
  };
}
