import { radEventListeners } from "rad-event-listeners";
import { useSyncExternalStore } from "react";

import { getToday } from "./lib";
import type { IsoDate } from "./lib";

function subscribe(onChange: () => void) {
  const unsubscribeDocument = radEventListeners(document, { visibilitychange: onChange });
  const unsubscribeWindow = radEventListeners(window, { focus: onChange });

  return () => {
    unsubscribeDocument();
    unsubscribeWindow();
  };
}

const getSnapshot = (): IsoDate => getToday().toString();

/**
 * Today's date, checked on each render and when the user returns to the page.
 * React Compiler would keep the first result of calling `getToday` while rendering.
 */
export function useToday() {
  return useSyncExternalStore(subscribe, getSnapshot, getSnapshot);
}
