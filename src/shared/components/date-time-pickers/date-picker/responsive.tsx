import { useCallback, useRef, useSyncExternalStore } from "react";

import { useNativeFormValue } from "#/shared/hooks/use-native-form-value";
import { mergeRefs } from "#/shared/lib/merge-refs";

import { DockedDatePicker } from "./docked";
import { DateField } from "./field";
import type { DateFieldProps } from "./field";

// Matches the `--laptop` and `--desktop` custom media in src/shared/styles/breakpoints.css.
const dockedMediaQuery = "(min-width: 1240px)";

function subscribeToDockedMedia(onChange: () => void) {
  const query = matchMedia(dockedMediaQuery);
  query.addEventListener("change", onChange);
  return () => query.removeEventListener("change", onChange);
}

function getDockedMediaMatch() {
  return matchMedia(dockedMediaQuery).matches;
}

// The server cannot measure the viewport, so it renders the modal field and the
// client switches to the docked picker after hydration on wider windows.
function getServerDockedMediaMatch() {
  return false;
}

export type ResponsiveDatePickerProps = DateFieldProps;

export function ResponsiveDatePicker({ ref, ...props }: ResponsiveDatePickerProps) {
  const inputRef = useRef<HTMLInputElement>(null);
  const mergedRef = useCallback(
    (element: HTMLInputElement | null) => {
      const setRefs = mergeRefs(inputRef, ref);
      return setRefs(element);
    },
    [ref],
  );
  const { value, setValue } = useNativeFormValue({
    ref: inputRef,
    value: props.value,
    defaultValue: props.defaultValue ?? null,
    onValueChange: props.onValueChange,
  });
  const docked = useSyncExternalStore(
    subscribeToDockedMedia,
    getDockedMediaMatch,
    getServerDockedMediaMatch,
  );

  const fieldProps = { ...props, ref: mergedRef, value, onValueChange: setValue };
  return docked ? <DockedDatePicker {...fieldProps} /> : <DateField {...fieldProps} />;
}
