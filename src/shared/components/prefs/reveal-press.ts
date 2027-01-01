import { radEventListeners } from "rad-event-listeners";

/**
 * Browsers send every press during a page view transition to the root element, so it would miss the
 * control under it and light-dismiss an open dialog. Instead, the first press ends the transition
 * and clicks what is really there. Returns a function that stops listening for a new press.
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
              if (element instanceof HTMLElement && element !== root) element.click();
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
