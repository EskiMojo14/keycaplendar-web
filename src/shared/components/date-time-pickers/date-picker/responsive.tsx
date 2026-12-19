import { useState, useSyncExternalStore } from "react";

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

export function ResponsiveDatePicker(props: ResponsiveDatePickerProps) {
  const matchesDocked = useSyncExternalStore(
    subscribeToDockedMedia,
    getDockedMediaMatch,
    getServerDockedMediaMatch,
  );
  // Swapping variants replaces the input, which would drop focus and any draft
  // text, so keep the focused variant until blur commits the draft.
  const [focusedVariant, setFocusedVariant] = useState<boolean | null>(null);
  const docked = focusedVariant ?? matchesDocked;

  const fieldProps: DateFieldProps = {
    ...props,
    onFocus: (event) => {
      setFocusedVariant(docked);
      props.onFocus?.(event);
    },
    // The field commits its draft before calling this, in the same batch.
    onBlur: (event) => {
      setFocusedVariant(null);
      props.onBlur?.(event);
    },
  };
  return docked ? <DockedDatePicker {...fieldProps} /> : <DateField {...fieldProps} />;
}
