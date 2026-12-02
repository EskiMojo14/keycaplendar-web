import { flushSync } from "react-dom";

type DatePickerTransitionUpdate = () => void;
export type DatePickerTransitionType = "next" | "previous" | "view";

export function transitionDatePickerElement(
  element: HTMLElement | null,
  update: DatePickerTransitionUpdate,
  type: DatePickerTransitionType = "view",
) {
  if (
    !element?.startViewTransition ||
    window.matchMedia("(prefers-reduced-motion: reduce)").matches
  ) {
    update();
    return;
  }

  const transition = element.startViewTransition({
    update: () => flushSync(update),
    types: [type],
  });
  // Starting another transition can skip the active one and reject `ready`.
  transition.ready.catch(() => {});
}
