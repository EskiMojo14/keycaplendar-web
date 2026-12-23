import { durationInMilliseconds } from "#/shared/styles/motion/time";

export interface CrossfadeRowsOptions {
  /** The live table, cloned to show the outgoing rows. */
  table: HTMLTableElement;
  /** The live rows, which fade in. */
  body: HTMLTableSectionElement;
  /** An empty, inert layer over the table that holds the outgoing rows. */
  overlay: HTMLElement;
  /** Applies the change synchronously, such as with `flushSync`. */
  update: () => void;
}

const running = new WeakMap<HTMLElement, Array<Animation>>();

/**
 * Crossfades a table's rows across a synchronous update, leaving its header live.
 *
 * View transitions can't be scoped to a `<tbody>`, and scoping one to the whole table would
 * freeze the header's own animations. Instead, a hidden-header clone of the table holds the
 * outgoing rows while the updated rows fade in beneath it.
 */
export function crossfadeRows({ table, body, overlay, update }: CrossfadeRowsOptions) {
  for (const animation of running.get(overlay) ?? []) animation.cancel();
  overlay.replaceChildren();
  // A cancelled fade restores full opacity, so the clone shows the rows as they now appear.
  const outgoing = table.cloneNode(true);
  if (!(outgoing instanceof HTMLTableElement)) throw new TypeError("Expected a table clone.");
  for (const element of outgoing.querySelectorAll("[id]")) element.removeAttribute("id");

  update();

  const style = getComputedStyle(table);
  const timing: KeyframeAnimationOptions = {
    duration: durationInMilliseconds(style, "--md-sys-motion-spring-default-effects-duration"),
    easing: style.getPropertyValue("--md-sys-motion-spring-default-effects").trim(),
  };
  // `animate` throws for easing the browser can't parse, such as `linear()` in older ones.
  if (!CSS.supports("animation-timing-function", String(timing.easing))) return;
  // Added only once the fade can start, as nothing else removes the clone.
  overlay.replaceChildren(outgoing);
  const fadeOut = outgoing.animate({ opacity: [1, 0] }, timing);
  const fadeIn = body.animate({ opacity: [0, 1] }, timing);
  running.set(overlay, [fadeOut, fadeIn]);
  void fadeOut.finished.then(
    () => {
      if (outgoing.parentNode === overlay) overlay.replaceChildren();
    },
    // A newer change cancelled this fade and already removed the clone.
    () => undefined,
  );
}
