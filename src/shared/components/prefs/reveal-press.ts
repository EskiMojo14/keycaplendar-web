import { radEventListeners } from "rad-event-listeners";

/** The width of the native thumb in `ColorSlider`, the only native range input. */
const rangeThumbWidth = 24;

/** Focuses the nearest focusable element to a press, as browsers do before a click. */
function focusNearest(pressed: HTMLElement) {
  for (
    let element: HTMLElement | null = pressed;
    element && element !== document.documentElement;
    element = element.parentElement
  ) {
    element.focus({ preventScroll: true });
    if (document.activeElement === element) return;
  }
}

/** Moves a range input's thumb to where it was pressed, which a synthetic click doesn't do. */
function moveRangeThumb(input: HTMLInputElement, clientX: number) {
  const { left, width } = input.getBoundingClientRect();
  const travelled = (clientX - left - rangeThumbWidth / 2) / (width - rangeThumbWidth);
  const fraction = input.matches(":dir(rtl)") ? 1 - travelled : travelled;
  const [min, max] = [Number(input.min), Number(input.max)];
  // The browser keeps the value within the input's range and on its step.
  input.valueAsNumber = min + fraction * (max - min);
  input.dispatchEvent(new Event("input", { bubbles: true }));
  input.dispatchEvent(new Event("change", { bubbles: true }));
}

/**
 * Browsers send every press during a page view transition to the root element, so it would miss the
 * control under it and light-dismiss an open dialog. Instead, the first press ends the transition
 * and focuses and clicks what is really there. Returns a function that stops listening for a new press.
 */
export function handleRevealPress(transition: ViewTransition) {
  const root = document.documentElement;
  const reveal = new AbortController();
  radEventListeners(
    window,
    {
      pointerdown(event) {
        if (event.target !== root || !event.isPrimary || event.button !== 0) return;
        reveal.abort();
        transition.skipTransition();

        const dialogs = [...document.querySelectorAll<HTMLDialogElement>('dialog[closedby="any"]')];
        for (const dialog of dialogs) dialog.setAttribute("closedby", "closerequest");
        const press = new AbortController();
        const finish = () => {
          press.abort();
          for (const dialog of dialogs) dialog.setAttribute("closedby", "any");
        };
        // These outlive the transition, which ends before the press does.
        radEventListeners(
          window,
          {
            async click({ target, clientX, clientY }) {
              finish();
              if (target !== root) return;
              // The page can only be hit again once the skipped transition has been removed.
              await Promise.allSettled([transition.finished]);
              const element = document.elementFromPoint(clientX, clientY);
              if (!(element instanceof HTMLElement) || element === root) return;
              focusNearest(element);
              if (element instanceof HTMLInputElement && element.type === "range") {
                if (!element.matches(":disabled")) moveRangeThumb(element, clientX);
              }
              element.click();
            },
            pointerdown: finish,
            pointercancel: finish,
          },
          { capture: true, signal: press.signal },
        );
      },
    },
    { capture: true, signal: reveal.signal },
  );
  return () => reveal.abort();
}
