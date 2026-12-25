/**
 * Runs a callback once the page has loaded and the browser is idle, for work that shouldn't
 * compete with the initial load. Returns a function that cancels it.
 */
export function onPageIdle(callback: () => void) {
  let cancelScheduled: (() => void) | undefined;
  const schedule = () => {
    // Safari doesn't enable idle callbacks by default.
    if (typeof requestIdleCallback === "function") {
      const handle = requestIdleCallback(callback);
      cancelScheduled = () => cancelIdleCallback(handle);
    } else {
      const handle = setTimeout(callback, 500);
      cancelScheduled = () => clearTimeout(handle);
    }
  };
  if (document.readyState === "complete") schedule();
  else window.addEventListener("load", schedule, { once: true });
  return () => {
    window.removeEventListener("load", schedule);
    cancelScheduled?.();
  };
}
