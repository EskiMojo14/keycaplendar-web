import { useSyncExternalStore } from "react";

import { DockedDatePicker } from "./docked";
import type { DockedDatePickerProps } from "./docked";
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

export type ResponsiveDatePickerProps = DateFieldProps & DockedDatePickerProps;

export function ResponsiveDatePicker(props: ResponsiveDatePickerProps) {
  const docked = useSyncExternalStore(
    subscribeToDockedMedia,
    getDockedMediaMatch,
    getServerDockedMediaMatch,
  );

  return docked ? <DockedDatePicker {...props} /> : <DateField {...props} />;
}
