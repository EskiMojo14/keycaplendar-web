import { vi } from "vite-plus/test";

export function useFakeTimers(options?: Parameters<typeof vi.useFakeTimers>[0]) {
  if (vi.isFakeTimers()) throw new Error("Fake timers are already in use.");
  vi.useFakeTimers(options);

  return {
    runOnlyPendingTimers: vi.runOnlyPendingTimers,
    runOnlyPendingTimersAsync: vi.runOnlyPendingTimersAsync,
    runAllTimers: vi.runAllTimers,
    runAllTimersAsync: vi.runAllTimersAsync,
    runAllTicks: vi.runAllTicks,
    advanceTimersByTime: vi.advanceTimersByTime,
    advanceTimersByTimeAsync: vi.advanceTimersByTimeAsync,
    advanceTimersToNextTimer: vi.advanceTimersToNextTimer,
    advanceTimersToNextTimerAsync: vi.advanceTimersToNextTimerAsync,
    advanceTimersToNextFrame: vi.advanceTimersToNextFrame,
    getTimerCount: vi.getTimerCount,
    clearAllTimers: vi.clearAllTimers,
    setSystemTime: vi.setSystemTime,
    getMockedSystemTime: vi.getMockedSystemTime,
    getRealSystemTime: vi.getRealSystemTime,
    setTimerTickMode: vi.setTimerTickMode,
    [Symbol.dispose]() {
      vi.useRealTimers();
    },
  };
}
