import { flushSync } from "react-dom";

import { durationInMilliseconds } from "#/shared/styles/motion/time";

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

interface DialogSurfaceBounds {
  inlineSize: number;
  blockSize: number;
  borderRadius: string;
}

function measureDialogSurface(dialog: HTMLElement, container: HTMLElement): DialogSurfaceBounds {
  return {
    inlineSize: dialog.getBoundingClientRect().width,
    blockSize: container.getBoundingClientRect().height,
    borderRadius: getComputedStyle(container).borderRadius,
  };
}

function motionTiming(style: CSSStyleDeclaration, token: string): KeyframeAnimationOptions {
  return {
    duration: durationInMilliseconds(style, `${token}-duration`),
    easing: style.getPropertyValue(token).trim(),
  };
}

/** The header stays in place while the rest of the picker fades through. */
function getModeContent(element: HTMLElement) {
  return [...element.children].filter(
    (child): child is HTMLElement => child instanceof HTMLElement && child.tagName !== "HEADER",
  );
}

const pendingModeUpdates = new WeakMap<HTMLElement, DatePickerTransitionUpdate>();

/**
 * Switches between calendar and input modes with a fade-through while the
 * dialog surface morphs between their sizes, including from the compact
 * full-screen layout to a basic dialog.
 *
 * A scoped View Transition would keep the picker at its old size until it
 * finishes, so the surface could not be measured for the morph.
 */
export function transitionDatePickerMode(
  element: HTMLElement | null,
  update: DatePickerTransitionUpdate,
) {
  const container = element?.closest<HTMLElement>(".dialog__container");
  const dialog = container?.parentElement;
  if (!element || !container || !dialog) {
    update();
    return;
  }

  // A second toggle during the fade-out applies the pending switch first.
  const pendingUpdate = pendingModeUpdates.get(element);
  pendingModeUpdates.delete(element);
  for (const animation of [
    ...dialog.getAnimations(),
    ...container.getAnimations(),
    ...getModeContent(element).flatMap((child) => child.getAnimations()),
  ]) {
    if (animation instanceof CSSAnimation || animation instanceof CSSTransition) continue;
    animation.cancel();
  }
  if (pendingUpdate) flushSync(pendingUpdate);

  const style = getComputedStyle(container);
  let fadeOut: Array<Animation> = [];
  const swap = () => {
    pendingModeUpdates.delete(element);
    const from = measureDialogSurface(dialog, container);
    flushSync(update);
    for (const animation of fadeOut) animation.cancel();
    const to = measureDialogSurface(dialog, container);
    const spatial = motionTiming(style, "--md-sys-motion-spring-default-spatial");

    // Lift the new mode's size caps so the surface starts from the old size.
    dialog.animate(
      [
        { inlineSize: `${from.inlineSize}px`, maxInlineSize: "none", maxBlockSize: "none" },
        { inlineSize: `${to.inlineSize}px`, maxInlineSize: "none", maxBlockSize: "none" },
      ],
      spatial,
    );
    container.animate(
      [
        { blockSize: `${from.blockSize}px`, borderRadius: from.borderRadius },
        { blockSize: `${to.blockSize}px`, borderRadius: to.borderRadius },
      ],
      spatial,
    );
    for (const child of getModeContent(element)) {
      child.animate(
        { opacity: [0, 1] },
        { ...motionTiming(style, "--md-sys-motion-spring-default-effects"), fill: "backwards" },
      );
    }
  };

  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    flushSync(update);
    return;
  }

  pendingModeUpdates.set(element, update);
  fadeOut = getModeContent(element).map((child) =>
    child.animate(
      { opacity: [1, 0] },
      { ...motionTiming(style, "--md-sys-motion-spring-fast-effects"), fill: "forwards" },
    ),
  );
  // Cancelled fade-outs reject, and the next toggle applies their update instead.
  void Promise.all(fadeOut.map((animation) => animation.finished)).then(swap, () => {});
}
