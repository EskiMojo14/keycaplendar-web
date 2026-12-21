import { createContext, useContext, useSyncExternalStore } from "react";

/** The current UTC date as an ISO calendar date, such as `2026-12-21`. */
export function currentUtcDate() {
  return new Date().toISOString().slice(0, 10);
}

/**
 * Supplies the UTC date the server rendered with, so hydration matches HTML that was cached or
 * rendered before the date changed.
 */
export const RenderUtcDateContext = createContext<string | undefined>(undefined);

const listeners = new Set<() => void>();
let midnightTimer: ReturnType<typeof setTimeout> | undefined;

function notify() {
  for (const listener of listeners) listener();
}

function scheduleMidnight() {
  const nextMidnight = new Date();
  nextMidnight.setUTCHours(24, 0, 0, 0);
  midnightTimer = setTimeout(() => {
    notify();
    scheduleMidnight();
  }, nextMidnight.getTime() - Date.now());
}

function subscribe(listener: () => void) {
  if (listeners.size === 0) {
    scheduleMidnight();
    // Timers can be delayed in hidden tabs or while the device sleeps.
    document.addEventListener("visibilitychange", notify);
  }
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
    if (listeners.size > 0) return;
    clearTimeout(midnightTimer);
    document.removeEventListener("visibilitychange", notify);
  };
}

/**
 * Reads the current UTC date as an ISO calendar date, updating when it changes. Server rendering
 * and hydration use the date from `RenderUtcDateContext`, then the browser's date takes over.
 */
export function useUtcToday() {
  const renderDate = useContext(RenderUtcDateContext);
  return useSyncExternalStore(subscribe, currentUtcDate, () => renderDate ?? currentUtcDate());
}
