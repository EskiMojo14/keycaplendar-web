import { expect, test } from "vite-plus/test";

import { advanceWave, getWaveAmplitude, type WaveClock } from "./wave";

test.each([
  { progress: undefined, amplitude: 1 },
  { progress: 0, amplitude: 0 },
  { progress: 0.1, amplitude: 0 },
  { progress: 0.100001, amplitude: 1 },
  { progress: 0.949999, amplitude: 1 },
  { progress: 0.95, amplitude: 0 },
  { progress: 1, amplitude: 0 },
])("uses Material wave amplitude at progress $progress", ({ progress, amplitude }) => {
  expect(getWaveAmplitude(progress)).toBe(amplitude);
});

test("holds the wave phase while motion is reduced and resumes without jumping", () => {
  const clock: WaveClock = { offset: 0 };
  advanceWave(clock, 0, 1000, true);
  expect(advanceWave(clock, 100, 1000, true)).toBeCloseTo(0.1);
  expect(advanceWave(clock, 200, 1000, false)).toBeCloseTo(0.1);
  expect(advanceWave(clock, 5000, 1000, true)).toBeCloseTo(0.1);
  expect(advanceWave(clock, 5100, 1000, true)).toBeCloseTo(0.2);
});
