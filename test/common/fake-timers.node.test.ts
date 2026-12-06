import { expect, test, vi } from "vite-plus/test";

import { useFakeTimers } from "./fake-timers";

test("advances timers and restores real timers when the scope exits", async () => {
  const callback = vi.fn<() => void>();
  {
    using timers = useFakeTimers();
    setTimeout(callback, 100);
    await timers.advanceTimersByTimeAsync(99);
    expect(callback).not.toHaveBeenCalled();
    await timers.advanceTimersByTimeAsync(1);
    expect(callback).toHaveBeenCalledOnce();
  }
  expect(vi.isFakeTimers()).toBe(false);
});

test("restores timers after an error and rejects overlapping scopes", () => {
  expect(() => {
    using timers = useFakeTimers();
    expect(timers.getTimerCount()).toBe(0);
    expect(() => useFakeTimers()).toThrow("Fake timers are already in use.");
    throw new Error("Test error");
  }).toThrow("Test error");
  expect(vi.isFakeTimers()).toBe(false);
});
